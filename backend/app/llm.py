"""LLM access: Claude or Gemini, whichever has credentials; every caller has an offline path.

Two model roles, per the design doc: a frontier model for tutoring/mentoring/grading, and a
cheaper model for bulk extraction. Callers get None back when the LLM is unavailable or a call
fails, and must fall back to their deterministic implementation.
"""
import logging
import os
from pathlib import Path
from typing import TypeVar

from pydantic import BaseModel

from . import config

log = logging.getLogger("fp.llm")
_client = None
_disabled_reason: str | None = None
T = TypeVar("T", bound=BaseModel)


def _has_claude() -> bool:
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"):
        return True
    # `ant auth login` stores a profile the SDK's zero-arg client picks up.
    return (Path.home() / ".config" / "anthropic").is_dir()


def _gemini_key() -> str:
    return os.environ.get("GEMINI_API_KEY") or os.environ.get("GEMINI_KEY") or os.environ.get("GOOGLE_API_KEY") or ""


def provider() -> str | None:
    """'claude', 'gemini' or None (offline)."""
    mode = config.LLM_MODE
    if mode == "offline" or _disabled_reason:
        return None
    if mode in ("auto", "claude") and _has_claude():
        return "claude"
    if mode in ("auto", "gemini") and _gemini_key():
        return "gemini"
    return None


_budget: int | None = 0  # calls left in the current pipeline run; 0 outside a run, so nothing else can spend


def available(learner: bool = False) -> bool:
    """Whether a call may be made. Learner-facing callers pass learner=True and are refused unless enabled."""
    if provider() is None:
        return False
    if learner:
        return config.LLM_LEARNER_FEATURES
    return _budget is None or _budget > 0


def start_budget(calls: int | None) -> None:
    """Set the model calls the backend job may make (0 stops them; None removes the cap)."""
    global _budget
    _budget = calls


def budget_left() -> int | None:
    return _budget


def _spend(learner: bool) -> bool:
    global _budget
    if not available(learner):
        return False
    if not learner and _budget is not None:
        _budget -= 1
    return True


def _model_for(model: str | None, role: str) -> str:
    """Callers name Claude models; with Gemini, map them to the matching Gemini role."""
    if provider() == "gemini":
        return config.GEMINI_EXTRACT_MODEL if (model == config.EXTRACT_MODEL or (model is None and role == "extract")) else config.GEMINI_MODEL
    return model or (config.EXTRACT_MODEL if role == "extract" else config.TUTOR_MODEL)


def model_label(role: str = "tutor") -> str:
    """Kept generic on purpose: which provider or model is used is not shown to learners."""
    return "ai" if available() else "offline"


def status() -> dict:
    """What the API may say publicly: whether a model helps, never which provider, model or key."""
    on = provider() is not None
    return {"pipeline": on, "learner_features": on and config.LLM_LEARNER_FEATURES}


def private_status() -> dict:
    """Full detail for server logs only."""
    p = provider()
    why = ("FP_LLM=offline" if config.LLM_MODE == "offline" else _disabled_reason or
           ("no Anthropic credentials or GEMINI_API_KEY found" if p is None else ""))
    return {"provider": p, "reason": why, "tutor_model": _model_for(None, "tutor") if p else None,
            "extract_model": _model_for(None, "extract") if p else None, "learner_features": config.LLM_LEARNER_FEATURES,
            "budget_left": _budget}


def _get_client():
    global _client
    if _client is None:
        import anthropic

        _client = anthropic.Anthropic()
    return _client


def _handle(e: Exception) -> None:
    """Auth problems switch the app to offline mode; transient ones only fail the call."""
    global _disabled_reason
    import anthropic

    if isinstance(e, (anthropic.AuthenticationError, anthropic.PermissionDeniedError)):
        _disabled_reason = f"Claude API rejected the credentials ({type(e).__name__})"
    elif isinstance(e, anthropic.NotFoundError):
        _disabled_reason = "Claude API: model not found (check FP_TUTOR_MODEL / FP_EXTRACT_MODEL)"
    elif isinstance(e, anthropic.RateLimitError):
        log.warning("Claude API rate limited; using offline path for this call")
    elif isinstance(e, anthropic.APIStatusError):
        log.warning("Claude API error %s: %s", e.status_code, e.message)
    elif isinstance(e, anthropic.APIConnectionError):
        log.warning("Claude API unreachable; using offline path for this call")
    else:
        log.warning("LLM call failed: %s", e)


# ------------------------------------------------------------------ Gemini (REST, no SDK needed)
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


GEMINI_TIMEOUT_S = 45


def _gemini(system: str, messages: list[dict], model: str, max_tokens: int, json_mode: bool = False) -> str | None:
    """One Gemini call. When the model is overloaded or slow, try the lighter model once before giving up."""
    out, retry = _gemini_once(system, messages, model, max_tokens, json_mode)
    if out is None and retry and model != config.GEMINI_EXTRACT_MODEL:
        log.info("Gemini %s busy; retrying with %s", model, config.GEMINI_EXTRACT_MODEL)
        out, _ = _gemini_once(system, messages, config.GEMINI_EXTRACT_MODEL, max_tokens, json_mode)
    return out


def _gemini_once(system: str, messages: list[dict], model: str, max_tokens: int, json_mode: bool) -> tuple[str | None, bool]:
    """Returns (text or None, whether a retry on another model makes sense)."""
    global _disabled_reason
    import httpx

    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]} for m in messages],
        # Gemini's thinking tokens count against the output limit, so leave room beyond the answer itself.
        "generationConfig": {"maxOutputTokens": max(max_tokens, 8192), **({"responseMimeType": "application/json"} if json_mode else {})},
    }
    try:
        r = httpx.post(GEMINI_URL.format(model=model), json=body, headers={"x-goog-api-key": _gemini_key()}, timeout=GEMINI_TIMEOUT_S)
    except httpx.TimeoutException:
        log.warning("Gemini %s timed out after %ss", model, GEMINI_TIMEOUT_S)
        return None, True
    except httpx.HTTPError as e:
        log.warning("Gemini unreachable (%s); using offline path for this call", type(e).__name__)
        return None, False
    if r.status_code != 200:
        msg = ""
        try:
            msg = r.json().get("error", {}).get("message", "")[:200]
        except ValueError:
            pass
        if r.status_code in (401, 403) or (r.status_code == 400 and "API key" in msg):
            _disabled_reason = f"Gemini rejected the API key ({r.status_code})"
        elif r.status_code == 404:
            _disabled_reason = f"Gemini model '{model}' not found (set FP_GEMINI_MODEL)"
        else:
            log.warning("Gemini error %s: %s", r.status_code, msg)
        return None, r.status_code in (429, 500, 503, 504)
    data = r.json()
    cands = data.get("candidates") or []
    if not cands or cands[0].get("finishReason") in ("SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST"):
        return None, False
    if cands[0].get("finishReason") == "MAX_TOKENS" and json_mode:
        return None, False
    text = "".join(p.get("text", "") for p in (cands[0].get("content") or {}).get("parts", []) if not p.get("thought")).strip()
    return text or None, False


def chat(system: str, messages: list[dict], *, model: str | None = None, max_tokens: int = 4000,
         effort: str = "medium", learner: bool = False) -> str | None:
    """Free-text reply, or None when the caller should use its offline path."""
    if not _spend(learner):
        return None
    model = _model_for(model, "tutor")
    if provider() == "gemini":
        return _gemini(system, messages, model, max_tokens)
    try:
        kwargs = dict(model=model, max_tokens=max_tokens, system=system, messages=messages,
                      output_config={"effort": effort})
        if model.startswith(("claude-opus-5", "claude-fable-5", "claude-sonnet-5-5")):
            # Server-side refusal fallback: a policy decline is re-run on a fallback model.
            resp = _get_client().beta.messages.create(
                betas=["server-side-fallback-2026-07-01"], fallbacks="default", **kwargs)
        else:
            resp = _get_client().messages.create(**kwargs)
        if resp.stop_reason == "refusal":
            return None
        text = "".join(b.text for b in resp.content if b.type == "text").strip()
        return text or None
    except Exception as e:
        _handle(e)
        return None


def parse(system: str, user: str, schema: type[T], *, model: str | None = None,
          max_tokens: int = 8000, learner: bool = False) -> T | None:
    """Schema-validated structured output, or None when unavailable."""
    if not _spend(learner):
        return None
    if provider() == "gemini":
        import json

        from pydantic import ValidationError
        schema_json = json.dumps(schema.model_json_schema())
        out = _gemini(f"{system}\n\nReply with only a JSON object that matches this JSON Schema:\n{schema_json}",
                      [{"role": "user", "content": user}], _model_for(model, "extract"), max_tokens, json_mode=True)
        if not out:
            return None
        try:
            return schema.model_validate_json(out.removeprefix("```json").removesuffix("```").strip())
        except ValidationError as e:
            log.warning("Gemini returned JSON that does not match %s: %s", schema.__name__, str(e)[:200])
            return None
    try:
        resp = _get_client().messages.parse(
            model=model or config.EXTRACT_MODEL, max_tokens=max_tokens, system=system,
            messages=[{"role": "user", "content": user}], output_format=schema)
        if resp.stop_reason in ("refusal", "max_tokens"):
            return None
        return resp.parsed_output
    except Exception as e:
        _handle(e)
        return None
