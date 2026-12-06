"""Rebuild each kit's .ipynb from its script, so the notebook (for Colab) never drifts from the code.

Run from the repo root:  python kits/make_notebooks.py
A kit takes part when its folder has notebook.json: {"script": "...", "intro": "...", "runs": [[note, args], ...]}.
"""
from __future__ import annotations

import json
from pathlib import Path

KITS = Path(__file__).resolve().parent


def md(text: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": text.strip().splitlines(keepends=True)}


def code(text: str) -> dict:
    return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [],
            "source": text.strip().splitlines(keepends=True)}


def build(kit: Path) -> Path | None:
    spec_file = kit / "notebook.json"
    if not spec_file.exists():
        return None
    spec = json.loads(spec_file.read_text())
    script = spec["script"]
    source = (kit / script).read_text()
    cells = [md(spec["intro"]), code(f"%%writefile {script}\n{source}"), md("## Run it"), code(f"!python {script}")]
    cells.append(md("## Now change this\nBefore each run, write down what you expect. Then run it."))
    for note, args in spec["runs"]:
        cells += [md(note), code(f"!python {script} {args}".strip())]
    if spec.get("plot"):
        cells += [md("## See the boundary"), code(f"!python {script} {spec['plot']} --plot\nfrom IPython.display import Image\nImage('boundary.png')")]
    nb = {"cells": cells, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}, "language_info": {"name": "python"}},
          "nbformat": 4, "nbformat_minor": 5}
    out = kit / (Path(script).stem + ".ipynb")
    out.write_text(json.dumps(nb, indent=1) + "\n")
    return out


if __name__ == "__main__":
    for k in sorted(p for p in KITS.iterdir() if p.is_dir()):
        if (out := build(k)):
            print("wrote", out.relative_to(KITS.parent))
