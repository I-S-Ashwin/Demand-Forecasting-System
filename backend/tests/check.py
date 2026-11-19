"""Compare the app with the notebook results. Run from backend: python -m tests.check"""

from forecast import *
from fastapi.testclient import TestClient
from main import app
from hashlib import sha256



def code(path):
    """Only the code cells, so text in a notebook can still be edited."""
    cells = json.loads(path.read_text(encoding="utf-8"))["cells"]
    return "\n".join("".join(c["source"]) for c in cells if c["cell_type"] == "code")


expected = json.loads((root / "tests/notebook_hashes.json").read_text())
books = root.parent / "notebooks"
assert sorted(p.name for p in books.iterdir() if p.name not in {".ipynb_checkpoints", "Demand_Forecasting.ipynb"}) == sorted(expected)
for name, digest in expected.items():
    assert sha256(code(books / name).encode()).hexdigest() == digest, name
X = ml.make_features(sales, flags.to_numpy(), future)
pred = ml.predict_models(bundle["models"], X)["Boosted trees"]
np.testing.assert_allclose(pred, upcoming.Global, atol=1e-6)
labels = [ml.classify_one(h)[-1] for h in ml.past_56(sales, future)]
assert np.array_equal(np.repeat(labels, 16), upcoming.pattern)
chosen = np.where(
    upcoming.method == "Yesterday", np.repeat(sales.values[:, -1], 16), pred
)
np.testing.assert_allclose(chosen, upcoming.Selected, atol=1e-6)
plan = ml.stock_plan(upcoming)
saved = (
    pd.read_csv(inventory / "simulated_inventory_plan.csv").set_index(key).sort_index()
)
np.testing.assert_allclose(plan.suggested_units, saved.suggested_units, atol=1e-6)
assert list(plan.index) == list(saved.index)
print("Matched 28,512 global and adaptive forecasts and 1,782 order quantities.")
report = ml.simulate(replay, ml.stock_plan(replay), 7, 7)
np.testing.assert_allclose(report["Fill %"], 94.75940351333696)
from unittest.mock import patch
with patch('game.accuracy.run_batch'), TestClient(app) as client:
    for pair in [(1, "DAIRY"), (54, "AUTOMOTIVE"), (6, "SCHOOL AND OFFICE SUPPLIES")]:
        res = client.post(
            "/api/forecast", json=dict(store=pair[0], family=pair[1],archive=True)
        ).json()
        np.testing.assert_allclose(
            res["series"]["Selected"],
            upcoming.set_index(key).loc[pair, "Selected"],
            atol=1e-6,
        )
        np.testing.assert_allclose(
            res["plan"]["suggested_units"],
            saved.loc[pair, "suggested_units"],
            atol=0.0001,
        )
    for body in [
        dict(store=55),
        dict(mode="Replay", change=1),
        dict(lead=13),
        dict(recent=[-1] * 56),
    ]:
        assert client.post("/api/forecast", json=body).status_code == 422
    z = client.post("/api/forecast", json=dict(recent=[0] * 56)).json()
    assert z["pattern"] == "Inactive" and sum(z["series"]["Selected"]) == 0
    assert client.get("/api/catalog").status_code == 200
print("Replay, validation, inactive history and inference passed.")
