"""Every lab and challenge must be solvable (reference solution passes) and must not pass untouched."""
import pytest

from app import sandbox
from app.seed.loader import MODULES

TASKS = [(m["id"], kind, m[kind]) for m in MODULES for kind in ("lab", "challenge")]


@pytest.mark.parametrize("module_id,kind,task", TASKS, ids=[f"{m}-{k}" for m, k, _ in TASKS])
def test_reference_solution_passes_and_starter_does_not(module_id, kind, task):
    solved = sandbox.run(task["solution"], task["check"])
    assert solved["passed"], (solved["error"], [c for c in solved["checks"] if not c["ok"]])
    assert not sandbox.run(task["starter"], task["check"])["passed"]


def test_sandbox_has_no_network_and_stops_runaway_code():
    r = sandbox.run("import urllib.request\nurllib.request.urlopen('http://example.com', timeout=3)")
    assert r["error"]
    if sandbox.bwrap_works():
        hidden = sandbox.run("import os\nprint(sorted(os.listdir(os.path.expanduser('~'))))")
        assert ".ssh" not in hidden["stdout"] and ".config" not in hidden["stdout"]
