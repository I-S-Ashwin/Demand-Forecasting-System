"""Refresh the deployment copy after rebuilding the notebook sales table."""
import gzip
import hashlib
import shutil
from pathlib import Path

source = Path(__file__).resolve().parents[1] / "model_files/Favorita_Advanced/00_Foundation/family_csv_work/daily.csv"
target = source.with_suffix(".csv.gz")
temp = target.with_suffix(".gz.tmp")
with source.open("rb") as raw, temp.open("wb") as output:
    with gzip.GzipFile(filename="", fileobj=output, mode="wb", mtime=0, compresslevel=6) as archive:
        shutil.copyfileobj(raw,archive)
with source.open("rb") as raw, gzip.open(temp,"rb") as unpacked:
    assert hashlib.file_digest(raw,"sha256").digest()==hashlib.file_digest(unpacked,"sha256").digest()
temp.replace(target)
print(target.name, target.stat().st_size, "bytes verified")
