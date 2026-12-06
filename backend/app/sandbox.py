"""Lab sandbox: runs learner code plus a lab's grading checks in an isolated child process.

The doc calls for containerised notebooks with GPU quotas. Locally there is no container
runtime, so isolation is process-level: a fresh interpreter in a throwaway directory with CPU,
memory and wall-clock limits and, where bubblewrap works on this machine, no network and a
read-only filesystem. Labs use small NumPy models so they finish in seconds on a CPU.
"""
import json
import os
import resource
import shutil
import subprocess
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

from . import config

SENTINEL = "@@FP_RESULT@@"

HARNESS = r'''
import io, json, sys, traceback, types
import contextlib

sys.path.insert(0, ".")  # helper modules placed beside the learner's code (e.g. probe1 in project notebooks)

SENTINEL = "@@FP_RESULT@@"
src = open("learner.py").read()
ns = {"__name__": "__main__"}
buf = io.StringIO()
error = None
try:
    with contextlib.redirect_stdout(buf):
        exec(compile(src, "learner.py", "exec"), ns)
except BaseException:
    tb = traceback.format_exc()
    # keep only the learner-relevant part of the traceback
    idx = tb.find('File "learner.py"')
    error = tb[idx:] if idx >= 0 else tb
out = buf.getvalue()
checks = []

def check(name, fn):
    try:
        res = fn()
        ok, detail = (res if isinstance(res, tuple) else (res, ""))
        checks.append({"name": name, "ok": bool(ok), "detail": str(detail)})
    except BaseException as e:
        checks.append({"name": name, "ok": False, "detail": f"{type(e).__name__}: {e}"})

if error is None and os_check:
    L = types.SimpleNamespace(**ns)
    try:
        exec(compile(open("check.py").read(), "check.py", "exec"), {"L": L, "ns": ns, "out": out, "check": check})
    except BaseException as e:
        checks.append({"name": "grader", "ok": False, "detail": f"{type(e).__name__}: {e}"})
sys.stdout.write(SENTINEL + json.dumps({"stdout": out[-20000:], "error": error, "checks": checks}))
'''


def _limits():
    resource.setrlimit(resource.RLIMIT_CPU, (config.SANDBOX_TIMEOUT_S, config.SANDBOX_TIMEOUT_S + 2))
    resource.setrlimit(resource.RLIMIT_AS, (2 * 1024**3, 2 * 1024**3))
    resource.setrlimit(resource.RLIMIT_FSIZE, (16 * 1024**2, 16 * 1024**2))
    os.setsid()


@lru_cache(maxsize=1)
def bwrap_works() -> bool:
    exe = shutil.which("bwrap")
    if not exe:
        return False
    try:
        r = subprocess.run([exe, "--ro-bind", "/", "/", "--unshare-net", "--die-with-parent", "true"],
                           capture_output=True, timeout=5)
        return r.returncode == 0
    except Exception:
        return False


@lru_cache(maxsize=1)
def _interpreter_dirs() -> list[str]:
    """Directories the interpreter needs: the venv, the base install, and symlink hops between."""
    dirs = {sys.prefix, sys.base_prefix, os.path.realpath(sys.base_prefix)}
    path = sys.executable
    for _ in range(8):
        if not os.path.islink(path):
            break
        path = os.path.join(os.path.dirname(path), os.readlink(path))
        root = os.path.dirname(os.path.dirname(path))
        dirs.update({root, os.path.realpath(root)})
        if os.path.islink(root):  # bwrap needs the link itself to exist inside the sandbox
            dirs.add(os.path.dirname(root))
    real = sorted({d for d in dirs if not os.path.islink(d)}, key=len)
    return [d for i, d in enumerate(real) if not any(d.startswith(o + os.sep) for o in real[:i])]


@lru_cache(maxsize=1)
def _package_dirs() -> list[str]:
    """Where the packages labs import (NumPy) are installed. On a normal venv the child finds them by itself; on
    hosts that add an extra package directory to the server's path at runtime (such as Vercel), the isolated child
    (`python -I`) would not see it, so the harness adds it."""
    import numpy
    site = str(Path(numpy.__file__).resolve().parent.parent)
    probe = subprocess.run([sys.executable, "-I", "-c", "import sys; print('\\n'.join(sys.path))"],
                           capture_output=True, text=True, timeout=10, env={"PATH": "/usr/bin:/bin"})
    default = {str(Path(p).resolve()) for p in probe.stdout.splitlines() if p}
    return [] if site in default else [site]


def isolation() -> str:
    return "bubblewrap (no network, read-only filesystem, home directory hidden) + resource limits" if bwrap_works() \
        else "separate process + resource limits (no container runtime on this machine)"


def run(code: str, check_code: str | None = None, modules: dict[str, str] | None = None) -> dict:
    """Execute learner code (and optional checks). Returns stdout, error, checks, passed.
    `modules` maps a module name to source that the code may import."""
    work = Path(tempfile.mkdtemp(prefix="fp-lab-"))
    try:
        for name, source in (modules or {}).items():
            (work / f"{name}.py").write_text(source)
        (work / "learner.py").write_text(code)
        (work / "check.py").write_text(check_code or "")
        extra = "".join(f"import sys; sys.path.append({d!r})\n" for d in _package_dirs())
        (work / "harness.py").write_text(extra + f"os_check = {bool(check_code)!r}\n" + HARNESS)
        cmd = [sys.executable, "-I", "harness.py"]
        if bwrap_works():
            # Hide the home directory (other than the interpreter itself) from learner code.
            home = str(Path.home())
            keep = [p for p in _interpreter_dirs() + _package_dirs() if p.startswith(home)]
            binds = [a for p in keep for a in ("--ro-bind", p, p)]
            cmd = ["bwrap", "--ro-bind", "/", "/", "--tmpfs", "/tmp", "--tmpfs", home, *binds,
                   "--bind", str(work), str(work),
                   "--dev", "/dev", "--proc", "/proc", "--unshare-net", "--unshare-pid",
                   "--die-with-parent", "--chdir", str(work)] + cmd
        env = {"PATH": "/usr/bin:/bin", "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1",
               "MKL_NUM_THREADS": "1", "HOME": str(work), "PYTHONDONTWRITEBYTECODE": "1"}
        try:
            proc = subprocess.run(cmd, cwd=work, env=env, capture_output=True, text=True,
                                  timeout=config.SANDBOX_TIMEOUT_S, preexec_fn=_limits)
        except subprocess.TimeoutExpired:
            return {"stdout": "", "error": f"Timed out after {config.SANDBOX_TIMEOUT_S}s. "
                    "Labs are sized to finish in a few seconds; look for an infinite loop.",
                    "checks": [], "passed": False}
        raw = proc.stdout
        if SENTINEL not in raw:
            err = (proc.stderr or "").strip()[-2000:] or "The run was killed (memory or CPU limit)."
            return {"stdout": raw[-20000:], "error": err, "checks": [], "passed": False}
        res = json.loads(raw.split(SENTINEL, 1)[1])
        res["passed"] = bool(check_code) and res["error"] is None and bool(res["checks"]) \
            and all(c["ok"] for c in res["checks"])
        return res
    finally:
        shutil.rmtree(work, ignore_errors=True)
