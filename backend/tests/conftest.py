"""Tests run against a throwaway SQLite database, offline, with the scheduler and network off."""
import os
import tempfile

_tmp = tempfile.mkdtemp(prefix="fp-test-")
os.environ["FP_DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["FP_SCHEDULER"] = "0"   # no pipeline run, so no network
os.environ["FP_LLM"] = "offline"   # deterministic graders and tutor
os.environ["FP_EMBED"] = "hash"    # no model download

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


@pytest.fixture(scope="session")
def client():
    from app.main import app
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def modules():
    from app.seed.loader import MODULES
    return MODULES
