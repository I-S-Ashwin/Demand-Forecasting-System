"""Forward completed CSV exports to the local inventory API."""
import argparse
import csv
import getpass
import http.client
import json
import os
from pathlib import Path
import time
import uuid

def send(rows, key):
    client = http.client.HTTPConnection("127.0.0.1",8002,timeout=30)
    try:
        client.request("POST","/api/inventory/pos",json.dumps({"events":rows}),
                       {"Authorization":"Bearer "+key,"Content-Type":"application/json"})
        response = client.getresponse()
        if response.status == 401:
            raise SystemExit("Invalid key. Reconnect using Inventory. File retained.")
        if response.status not in (200,400):
            raise OSError(f"Server returned {response.status}")
        result = json.loads(response.read())
        if response.status == 400:
            raise ValueError(result["detail"])
        return result
    finally:
        client.close()

def process(path,key):
    try:
        if path.stat().st_size > 2000000:
            raise ValueError("Split into files under 2 MB.")
        with path.open(encoding="utf-8-sig",newline="") as stream:
            reader = csv.DictReader(stream,strict=True)
            reader.fieldnames = [s.lower().strip() for s in reader.fieldnames or []]
            if sorted(reader.fieldnames) != sorted("event_id occurred_at store family action quantity".split()):
                raise ValueError("Use the stock-template.csv headers.")
            rows = []
            for row in reader:
                if None in row or len(rows)>=2000:
                    raise ValueError("Check column count and limit files to 2000 events.")
                rows.append(row)
        result = send(rows,key)
        message = f"{result['added']} added, {result['skipped']} skipped"
        folder = "archive"
    except (ValueError,csv.Error) as exc:
        folder = "rejected"
        message = str(exc)
    target = path.parent.parent / folder
    target.mkdir(exist_ok=True)
    output = target / (uuid.uuid4().hex+"-"+path.name)
    path.rename(output)
    print(path.name,folder,message,flush=True)
    if folder=="rejected":
        output.with_suffix(".txt").write_text(message,encoding="utf8")
    return folder

if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--folder",type=Path,default=Path.home()/"Favorita POS"/"inbox")
    parser.add_argument("--once",action="store_true")
    args = parser.parse_args()
    args.folder.mkdir(parents=True,exist_ok=True)
    print("Watching",args.folder)
    key = os.getenv("FAVORITA_POS_KEY") or getpass.getpass("Paste POS key (hidden): ").strip()
    if not key or not key.isascii() or not key.isprintable():
        raise SystemExit("Enter a valid key.")
    while True:
        try:
            for path in sorted(args.folder.glob("*.csv")):
                if not path.is_file() or path.name.startswith("."):
                    continue
                stamp = path.stat().st_mtime_ns
                time.sleep(2)
                if stamp != path.stat().st_mtime_ns:
                    break
                if process(path,key)=="rejected" and args.once:
                    raise SystemExit(1)
        except (OSError,http.client.HTTPException) as exc:
            print("Retrying in 5 seconds.",exc)
            if args.once:
                raise SystemExit(1)
        if args.once:
            break
        time.sleep(5)
