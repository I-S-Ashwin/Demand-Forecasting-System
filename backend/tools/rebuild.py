"""Retrain everything from the raw data. Stop the app first, then run from backend: python -m tools.rebuild"""

import shutil
from pathlib import Path
import subprocess
import sys
import nbformat
from nbclient import NotebookClient

base = Path(__file__).resolve().parents[1]
books = base.parent / "notebooks"
advanced = base / "model_files" / "Favorita_Advanced"
raw = base.parent / "data/raw"
work = advanced / "00_Foundation/family_csv_work"
if __name__ == "__main__":
    if not (raw / "train.csv").is_file():
        sys.exit("Expected data/raw/train.csv")
    pipeline = [
        "01_Data_Loading.ipynb",
        "02_Data_Cleaning.ipynb",
        "03_Exploratory_Data_Analysis.ipynb",
        "04_Baselines_and_Statistical_Models.ipynb",
        "05_Feature_Engineering.ipynb",
        "06_Model_Training_and_Tuning.ipynb",
        "07_Evaluation_Explainability_and_Impact.ipynb",
        "08_Demand_Classification.ipynb",
        # The adaptive policy reads the final forecast produced in 09.
        "09_Final_Forecast_and_Demo.ipynb",
        "10_Adaptive_Model_Selection.ipynb",
        "11_Inventory_Planning.ipynb",
    ]
    for name in pipeline:
        path = books / name
        book = nbformat.read(path, as_version=4)
        print("Executing", path, flush=True)
        client = NotebookClient(
            book,
            timeout=None,
            kernel_name="python3",
            resources={"metadata": {"path": str(path.parent)}},
        )
        client.execute()
    for name in ["stores.csv", "holidays_events.csv"]:
        shutil.copy2(raw / name, base / "model_files" / name)
    shutil.copy2(work / "family_model.joblib", base / "model_files/family_model.joblib")
    for step in ["tools.extract", "tests.check"]:
        subprocess.run([sys.executable, "-m", step], cwd=base, check=True)
