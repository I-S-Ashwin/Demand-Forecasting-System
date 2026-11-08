from django.test import TestCase, Client
from .views import play, Terms
from forecast import Scenario, forecast


class GameTests(TestCase):
    def post(self, **body):
        return self.client.post("/api/profile", body, content_type="application/json")

    def test_saved_guest(self):
        guest = self.client.get("/api/profile").json()
        self.assertEqual(guest["badges"], [])
        order = self.post(action="play", scenario={"mode": "Replay"}, terms={}).json()
        self.assertIn("Inventory Strategist", order["badges"])
        password = "Citrus_Market.5981"
        self.assertEqual(
            self.post(
                action="register", name="TestPlanner", password=password
            ).status_code,
            200,
        )
        self.post(action="logout")
        self.assertEqual(self.client.get("/api/profile").json()["history"], [])
        new = self.post(action="login", name="TestPlanner", password=password).json()
        self.assertEqual(new["history"], order["history"])
        self.assertFalse(Client().get("/api/profile").json()["history"])

    def test_csrf_and_inputs(self):
        self.assertEqual(
            Client(enforce_csrf_checks=True).post("/api/profile", {}).status_code, 403
        )
        self.assertEqual(
            self.post(action="play", scenario={"lead": 14}, terms={}).status_code, 400
        )
        self.assertEqual(
            self.post(action="play", scenario={}, terms={"price": -1}).status_code, 400
        )

    def test_conservation(self):
        for mode in ["Sandbox", "Replay"]:
            q = Scenario(mode=mode)
            d = forecast(q)
            r = play(q, Terms(event="Late truck", spoilage=2), d)
            self.assertGreater(r["days"][9 if mode == "Sandbox" else 7]["received"], 0)
            self.assertAlmostEqual(
                d["plan"]["on_hand"] + r["order"],
                sum(day["sold"] for day in r["days"]) + r["stock"] + r["waste"],
            )
