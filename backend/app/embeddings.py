"""Local text embeddings.

Default: a small open model (bge-small) run on CPU through fastembed. If the model cannot be
loaded (offline first run, FP_EMBED=hash), fall back to hashed word/character n-grams, which is
enough for keyword-ish matching but clusters noticeably worse.
"""
import hashlib
import logging
import re
import threading

import numpy as np

from . import config

log = logging.getLogger("fp.embed")
_lock = threading.Lock()
_model = None
_backend: str | None = None
HASH_DIM = 512


def _load():
    global _model, _backend
    with _lock:
        if _backend:
            return
        if config.EMBED_MODE != "hash":
            try:
                from fastembed import TextEmbedding

                _model = TextEmbedding(config.EMBED_MODEL, cache_dir=str(config.DATA_DIR / "models"))
                _backend = config.EMBED_MODEL
                return
            except Exception as e:  # network or model failure: degrade, don't crash
                log.warning("embedding model unavailable (%s); using hashed n-grams", e)
        _backend = "hash"


def backend() -> str:
    _load()
    return _backend or "hash"


def _hash_embed(text: str) -> np.ndarray:
    v = np.zeros(HASH_DIM, dtype=np.float32)
    words = re.findall(r"[a-z0-9]+", text.lower())
    feats = words + [f"{a}_{b}" for a, b in zip(words, words[1:])]
    for w in words:
        feats += [w[i:i + 4] for i in range(max(1, len(w) - 3))]
    for f in feats:
        h = int.from_bytes(hashlib.md5(f.encode()).digest()[:8], "little")
        v[h % HASH_DIM] += 1.0 if (h >> 63) & 1 else -1.0
    return v


def embed(texts: list[str]) -> np.ndarray:
    """Return an (n, d) float32 array of L2-normalised embeddings."""
    _load()
    if not texts:
        return np.zeros((0, dim()), dtype=np.float32)
    if _backend == "hash":
        out = np.stack([_hash_embed(t) for t in texts])
    else:
        out = np.asarray(list(_model.embed(texts, batch_size=32)), dtype=np.float32)
    norms = np.linalg.norm(out, axis=1, keepdims=True)
    return out / np.maximum(norms, 1e-9)


def dim() -> int:
    _load()
    return HASH_DIM if _backend == "hash" else 384


def to_blob(v: np.ndarray) -> bytes:
    return np.asarray(v, dtype=np.float32).tobytes()


def from_blob(b: bytes | None) -> np.ndarray | None:
    if not b:
        return None
    return np.frombuffer(b, dtype=np.float32)


def stack(blobs: list[bytes]) -> np.ndarray:
    return np.stack([np.frombuffer(b, dtype=np.float32) for b in blobs]) if blobs else np.zeros((0, dim()), np.float32)
