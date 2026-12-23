"""Manager-entered stock. Only explicit ledger entries can change the balance."""
import json
from decimal import Decimal
from typing import Literal
from django.db import IntegrityError
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .models import StockEntry
from .views import player, error


class StockKey(BaseModel):
    model_config = ConfigDict(extra="forbid")
    store: int = Field(ge=1, le=54)
    family: str = Field(min_length=1, max_length=100)


class Movement(StockKey):
    action: Literal["count", "receipt", "sale", "return", "waste"]
    quantity: Decimal = Field(ge=0, le=100000000, decimal_places=3)
    version: int = Field(ge=0, strict=True)


def entries(owner, key):
    return StockEntry.objects.filter(owner=owner, store=key.store, family=key.family).order_by("-version")


def status(rows, key):
    from .rolling import first_day
    recent = list(rows[:30])
    return JsonResponse(dict(
        forecast_start=first_day().isoformat(),store=key.store, family=key.family,
        balance=float(recent[0].balance) if recent else None,
        version=recent[0].version if recent else 0,
        entries=[dict(version=r.version, source=r.source, event_id=r.event_id, occurred_at=r.occurred_at, action=r.action, quantity=float(r.quantity),
                      balance=float(r.balance), recorded=r.recorded.isoformat()) for r in recent],
    ))


@ensure_csrf_cookie
@require_http_methods(["GET", "POST"])
def inventory(request):
    from forecast import sales
    try:
        if request.method == "GET":
            key = StockKey(**request.GET.dict())
        else:
            body = json.loads(request.body)
            if not isinstance(body, dict) or isinstance(body.get("store"), bool):
                return error("Send a store, family, action, quantity and version.")
            key = Movement(**body)
    except (ValidationError, ValueError, TypeError):
        return error("Check store, family, quantity (up to three decimal places) and version.")
    if (key.store, key.family) not in sales.index:
        return error("Unknown store or family.")
    owner = player(request)
    rows = entries(owner, key)
    if request.method == "GET":
        return status(rows, key)
    last = rows.first()
    conflict = "Stock changed elsewhere. Refresh the balance and check your entry."
    if key.version != (last.version if last else 0):
        return JsonResponse({"detail": conflict}, status=409)
    if key.action == "count":
        balance = key.quantity
    else:
        if not last or key.quantity <= 0:
            return error("Record an initial count, then enter a positive movement.")
        balance = last.balance + (key.quantity if key.action in ("receipt","return") else -key.quantity)
    if not 0 <= balance <= 100000000:
        return error("This entry would take stock outside 0–100,000,000 units.")
    try:
        # A unique revision prevents two tabs from posting the same change twice.
        StockEntry.objects.create(owner=owner, store=key.store, family=key.family,
            action=key.action, quantity=key.quantity, balance=balance, version=key.version+1)
    except IntegrityError:
        return JsonResponse({"detail": conflict}, status=409)
    return status(rows, key)


def apply_recorded_stock(owner, q, revision, data):
    last = entries(owner, q).first()
    if q.mode != "Sandbox" or type(revision) is not int or not last or last.version != revision:
        raise ValueError("Refresh recorded inventory.")
    plan = data["plan"].copy()
    plan["on_hand"] = float(last.balance)
    plan["suggested_units"] = max(0, plan["target_stock"] - plan["on_hand"])
    plan["below_reorder_point"] = plan["on_hand"] < plan["reorder_point"]
    return {**data, "plan": plan}
