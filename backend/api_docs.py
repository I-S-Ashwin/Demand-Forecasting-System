"""Describe Django endpoints alongside FastAPI without registering duplicate handlers."""
from typing import Literal
from fastapi import APIRouter
from fastapi.openapi.utils import get_openapi
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, SecretStr
from forecast import Scenario
from game.views import Look, Terms
from game.stock import Movement


class Credentials(BaseModel):
    action: Literal["register", "login"]
    name: str
    password: SecretStr


class Logout(BaseModel):
    action: Literal["logout"]


class Wardrobe(BaseModel):
    action: Literal["look"]
    avatar: Look


class Inspect(BaseModel):
    action: Literal["inspect"]
    scenario: Scenario
    compare: bool = False


class Play(BaseModel):
    action: Literal["play"]
    scenario: Scenario
    terms: Terms
    stock_version: int | None = None


class PlayerState(BaseModel):
    name: str
    authenticated: bool
    avatar: dict
    badges: list[str]
    patterns: list[str]
    stores: list[int]
    history: list[dict]
    result: dict | None


profiles = APIRouter(tags=["Django · Player"])


@profiles.get("/api/profile", response_model=PlayerState)
def read_player():
    """Load the current player, badges and up to 30 saved orders. Initializes a guest session."""


@profiles.post("/api/profile", response_model=PlayerState,
               responses={400: {"description": "Invalid input"}, 403: {"description": "CSRF check failed"}})
def update_player(body: Credentials | Logout | Wardrobe | Inspect | Play):
    """Changes your current session. Register or sign in, log out, save an avatar, inspect a forecast or simulate and save an order. Inspect and play may unlock badges. Send the csrftoken cookie value as X-CSRFToken. The local viewer handles this automatically."""


class InventoryState(BaseModel):
    store: int
    family: str
    forecast_start: str
    balance: float | None
    version: int
    entries: list[dict]


@profiles.get("/api/inventory", response_model=InventoryState)
def read_stock(store: int = 1, family: str = "DAIRY"):
    """Supply store and family. Empty registers have a null balance and version zero."""


@profiles.post("/api/inventory", response_model=InventoryState)
def record_stock(body: Movement):
    """Save a physical count, receipt, sale or waste. Include the current version from GET. A count replaces the balance. Other actions change it. Uses session cookies and X-CSRFToken."""


from game.intake import Batch


class KeyAction(BaseModel):
    action: Literal["create","revoke"]


@profiles.get("/api/inventory/connection")
def pos_status():
    """Signed-in manager only. Returns connected and last_received."""


@profiles.post("/api/inventory/connection")
def manage_pos_key(body: KeyAction):
    """Create a write key (shown once) or revoke it. Requires login and CSRF."""


@profiles.post("/api/inventory/import", openapi_extra={"requestBody":{"required":True,"content":{
    "multipart/form-data":{"schema":{"type":"object","required":["file"],"properties":{
        "file":{"type":"string","format":"binary"},"proof":{"type":"string"}}}}}}})
def preview_or_apply_csv():
    """Upload the template to preview. Repeat with the returned proof within 15 minutes to commit. Requires CSRF."""


@profiles.post("/api/inventory/pos")
def receive_pos_events(body: Batch):
    """Post chronological events. Start each store and family with a count. Reuse stable store-wide event IDs on retries. Returns added, skipped and changes."""


def install_docs(app):
    def schema():
        if app.openapi_schema:
            return app.openapi_schema
        doc = get_openapi(title=app.title, version=app.version,
            description="Explore store forecasts and player actions. Try the catalogue first. Profile requests use your current browser session.",
            routes=[*app.routes, *profiles.routes])
        for path, method, title in [
            ("/api/catalog", "get", "Browse stores, families and model results"),
            ("/api/forecast", "post", "Forecast 16 days for a store and family"),
        ]:
            operation = doc["paths"][path][method]
            operation.update(tags=["FastAPI · Forecasting"], summary=title)
        post = doc["paths"]["/api/profile"]["post"]
        post["responses"].pop("422", None)
        examples = {
            "inspect": dict(scenario={}, compare=True),
            "play": dict(scenario={}, terms={}),
            "look": dict(avatar=dict(person=0, shirt=0, skin=0, style="Bun", glasses=False)),
            "register": dict(name="", password=""),
            "login": dict(name="", password=""),
            "logout": {},
        }
        post["requestBody"]["content"]["application/json"]["examples"] = {
            key: {"value": dict(action=key, **fields)} for key, fields in examples.items()
        }
        for path in ("/api/inventory", "/api/profile"):
            for method, op in doc["paths"][path].items():
                op["responses"].pop("422", None)
                op["responses"]["400"] = {"description":"Invalid input"}
                if method=="post":
                    op["responses"]["409"] = {"description":"Stale stock version"}
                    op["responses"]["403"] = {"description":"CSRF check failed"}
        inv = doc["paths"]["/api/inventory"]
        for param in inv["get"]["parameters"]:
            param["required"] = True
        inv["post"]["requestBody"]["content"]["application/json"]["example"] = dict(
            store=1, family="DAIRY", action="count", quantity=120, version=0)
        doc["components"]["securitySchemes"] = {"POS":{"type":"http","scheme":"bearer"}}
        for name in ("import","connection","pos"):
            for op in doc["paths"]["/api/inventory/"+name].values():
                op["tags"] = ["Inventory sync"]
                op["responses"].pop("422",None)
                op["responses"].update({"400":{"description":"Invalid batch or action"},
                    "409":{"description":"Concurrent change or existing key"}})
                if name=="pos":
                    op["security"] = [{"POS":[]}]
                    op["responses"]["401"] = {"description":"Invalid key"}
                else:
                    op["responses"]["403"] = {"description":"Session or CSRF required"}
        app.openapi_schema = doc
        return doc

    app.openapi = schema

    @app.get("/docs", include_in_schema=False, response_class=HTMLResponse)
    def explorer():
        return """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Favorita World · API explorer</title>
<link rel="stylesheet" href="/api-ui/swagger-ui.css">
<style>body{margin:0;background:#fffaf0}header{background:#003e33;padding:22px 4%;display:flex;gap:24px;flex-wrap:wrap;font:bold 16px system-ui}header a{color:#ffda55}.swagger-ui .info{margin:24px 0}</style>
<header><a href="/">← Favorita World</a><a href="/openapi.json">OpenAPI JSON</a><a href="/api/catalog">Catalogue JSON</a></header>
<div id="swagger-ui"></div><script src="/api-ui/swagger-ui-bundle.js"></script>
<script src="/api-ui/viewer.js"></script></html>"""
