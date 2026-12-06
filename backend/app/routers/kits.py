"""Starter kits: real code learners download and run on their own computers.

Each kit is a folder under kits/ at the repo root with a kit.json. The server only reads and zips
those files; nothing is run here.
"""
import io
import json
import zipfile
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from .. import config

router = APIRouter(prefix="/api/kits")
KITS_DIR = config.BACKEND_DIR.parent / "kits"

# Kits that are designed but not written yet, shown so learners can see where the path goes.
PLANNED = [
    dict(number=2, title="Handwritten digits with PyTorch", level="Foundations",
         summary="The same ideas at real scale: a network that reads handwritten digits, and the tricks that make training work."),
    dict(number=3, title="Train a tiny GPT on a book", level="Language models",
         summary="Build a small next-word predictor and train it on a book on your laptop, then watch it learn to write."),
    dict(number=4, title="Fine-tune a small open model and measure it", level="Language models",
         summary="Teach an open model a new skill, and test honestly whether it got better or only looks better."),
    dict(number=5, title="Look inside a model", level="Advanced",
         summary="Find what single neurons in a real model respond to: the starting point of interpretability research."),
    dict(number=6, title="An assistant over your own documents", level="Advanced",
         summary="Run a model locally that answers from your files, and measure when it makes things up."),
]


@lru_cache(maxsize=1)
def _kits() -> dict[str, tuple[Path, dict]]:
    out = {}
    for meta_file in sorted(KITS_DIR.glob("*/kit.json")):
        meta = json.loads(meta_file.read_text())
        out[meta["id"]] = (meta_file.parent, meta)
    return out


def _get(kit_id: str) -> tuple[Path, dict]:
    if kit_id not in _kits():
        raise HTTPException(404, "There is no starter kit with that name.")
    return _kits()[kit_id]


@router.get("")
def list_kits():
    ready = sorted((m for _, m in _kits().values()), key=lambda m: m["number"])
    built = {m["number"] for m in ready}
    return {"kits": ready, "planned": [p for p in PLANNED if p["number"] not in built]}


@router.get("/{kit_id}")
def get_kit(kit_id: str):
    folder, meta = _get(kit_id)
    files = [dict(name=n, text=(folder / n).read_text()) for n in meta["files"] if n.endswith((".py", ".txt", ".md"))]
    return {**meta, "readme": (folder / "README.md").read_text(), "sources": files}


@router.get("/{kit_id}/download")
def download(kit_id: str):
    folder, meta = _get(kit_id)
    name = f"kit-{meta['number']}-{meta['id']}"
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for n in meta["files"]:
            z.write(folder / n, f"{name}/{n}")
    return Response(buf.getvalue(), media_type="application/zip",
                    headers={"Content-Disposition": f'attachment; filename="{name}.zip"'})


@router.get("/{kit_id}/files/{filename}")
def file(kit_id: str, filename: str):
    folder, meta = _get(kit_id)
    if filename not in meta["files"]:
        raise HTTPException(404, "That file is not part of this kit.")
    kind = "application/x-ipynb+json" if filename.endswith(".ipynb") else "text/plain; charset=utf-8"
    return Response((folder / filename).read_bytes(), media_type=kind,
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})
