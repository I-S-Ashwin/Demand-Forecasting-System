"""Make a ZIP of the project without raw data, databases, secrets or installed packages."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / f"{ROOT.name}.zip"

SKIP_FOLDERS = {".git", ".venv", "node_modules", "__pycache__", ".ipynb_checkpoints", ".ruff_cache", ".idea", "qa"}
SKIP_ENDINGS = (".log", ".blend1", ".sqlite3", ".sqlite3-shm", ".sqlite3-wal", ".pem", ".key", ".tmp")
SKIP_NAMES = {".django-key", ".sales-cache.joblib", "daily.csv"}


def wanted(path):
    local = path.relative_to(ROOT)
    if SKIP_FOLDERS & set(local.parts) or local.parts[:2] == ("data", "raw"):
        return False
    if path.name in SKIP_NAMES or path.name.startswith((".env", "block_")):
        return False
    return not path.name.endswith(SKIP_ENDINGS)


files = sorted(p for p in ROOT.rglob("*") if p.is_file() and wanted(p))
with ZipFile(OUTPUT, "w", ZIP_DEFLATED, compresslevel=5) as archive:
    for path in files:
        archive.write(path, path.relative_to(ROOT.parent))

with ZipFile(OUTPUT) as archive:
    assert archive.testzip() is None
    names = {name.split("/", 1)[1] for name in archive.namelist()}
for needed in ["README.md", "Start.cmd", "frontend/dist/index.html", "backend/main.py",
               "backend/model_files/family_model.joblib", "notebooks/Demand_Forecasting.ipynb"]:
    assert needed in names, needed
print(f"{len(names)} files saved to {OUTPUT}")
