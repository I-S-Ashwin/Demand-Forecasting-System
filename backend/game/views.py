import json
from django.db import transaction
from django.http import JsonResponse
from django.contrib.auth import login, logout, authenticate
from django.contrib.auth.forms import UserCreationForm
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods
from pydantic import BaseModel, Field, ConfigDict, ValidationError
from fastapi import HTTPException
from typing import Literal
from .models import Player


class Terms(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")
    price: float = Field(3, ge=0, le=10000)
    cost: float = Field(2, ge=0, le=10000)
    holding: float = Field(0.02, ge=0, le=100)
    penalty: float = Field(0.5, ge=0, le=10000)
    spoilage: float = Field(0, ge=0, le=100)
    order: float = Field(100, ge=0, le=300)
    event: Literal["Normal", "Festival", "Promotion", "Rain", "Late truck"] = "Normal"


class Look(BaseModel):
    person: int = Field(ge=0, le=3)
    shirt: int = Field(ge=0, le=4)
    skin: int = Field(ge=0, le=3)
    style: Literal["Bun", "Cap", "Crop"]
    glasses: bool


def play(q, t, data):
    # One shipment, received after the lead days. Economic assumptions are game-only.
    plan = data["plan"]
    stock = plan["on_hand"]
    order = plan["suggested_units"] * t.order / 100
    actual = data["series"].get("actual", data["series"]["Selected"])
    days = []
    for i, base in enumerate(actual):
        event = t.event if q.mode == "Sandbox" else "Normal"
        factor = (
            {"Festival": 1.55, "Promotion": 1.3, "Rain": 0.72}.get(event, 1)
            if 5 <= i <= 9
            else 1
        )
        demand = base * factor
        received = order if i == q.lead + (2 if event == "Late truck" else 0) else 0
        stock += received
        sold = min(stock, demand)
        spoil = (stock - sold) * t.spoilage / 100
        stock -= sold + spoil
        lost = demand - sold
        margin = (
            sold * (t.price - t.cost)
            - stock * t.holding
            - lost * t.penalty
            - spoil * t.cost
        )
        days.append(
            dict(
                demand=demand,
                received=received,
                sold=sold,
                stock=stock,
                waste=spoil,
                lost=lost,
                margin=margin,
            )
        )

    def total(k):
        return sum(day[k] for day in days)

    fill = 100 * total("sold") / total("demand") if total("demand") else None
    return dict(
        days=days,
        fill=fill,
        margin=total("margin"),
        lost=total("lost"),
        waste=total("waste"),
        order=order,
        procurement=order * t.cost,
        revenue=total("sold") * t.price,
        stock=stock,
    )


def player(request):
    if request.user.is_authenticated:
        return Player.objects.get_or_create(user=request.user)[0]
    item = Player.objects.filter(id=request.session.get("guest"), user=None).first()
    if not item:
        item = Player.objects.create()
        request.session["guest"] = item.pk
    return item


def error(message):
    return JsonResponse({"detail": message}, status=400)


@ensure_csrf_cookie
@require_http_methods(["GET", "POST"])
def profile(request):
    body = {}
    result = None
    try:
        if request.method == "POST":
            body = json.loads(request.body)
        if not isinstance(body, dict):
            return error("Expected JSON object.")
        action = body.get("action")
        if action in ["register", "login"]:
            name, password = body.get("name", ""), body.get("password", "")
            if (
                not isinstance(name, str)
                or not isinstance(password, str)
                or len(password) > 256
            ):
                return error("Invalid credentials.")
            if request.user.is_authenticated:
                return error("Sign out first.")
            if action == "register":
                form = UserCreationForm(
                    dict(username=name, password1=password, password2=password)
                )
                if not form.is_valid():
                    return error(next(iter(form.errors.values()))[0])
                user = form.save()
                guest = player(request)
                if guest.user_id is None:
                    guest.user = user
                    guest.save()
            else:
                user = authenticate(request, username=name, password=password)
                if not user:
                    return error("Check your username and password.")
            login(request, user)
        elif action == "logout":
            logout(request)
        p = player(request)
        if action in ["play", "inspect"]:
            from forecast import Scenario, forecast

            q = Scenario(**body["scenario"])
            data = forecast(q,p)
            if action=="play" and data.get("rolling"):
                current = data["rolling"]["stock_version"] or None
                if body.get("stock_version") != current or body.get("forecast_start",data["iso_dates"][0]) != data["iso_dates"][0]:
                    return JsonResponse({"detail":"Forecast changed. Refresh before simulating."},status=409)
            if action == "play":
                t = Terms(**body["terms"])
                if body.get("stock_version") is not None:
                    from .stock import apply_recorded_stock
                    try:
                        data = apply_recorded_stock(p, q, body["stock_version"], data)
                    except ValueError:
                        return JsonResponse({"detail": "Refresh your inventory before simulating."}, status=409)
                result = play(q, t, data)
                result["stock_version"] = body.get("stock_version")
                result["starting_stock"] = data["plan"]["on_hand"]
        with transaction.atomic():
            p = Player.objects.select_for_update().get(pk=p.pk)

            def earn(title):
                if title not in p.badges:
                    p.badges.append(title)

            if action == "look":
                look = Look(**body["avatar"])
                if look.shirt == 4 and len(p.badges) < 3:
                    return error("Earn three badges to unlock gold.")
                p.avatar = look.model_dump()
            if action in ["inspect", "play"]:
                earn("First Forecast")
                if data["pattern"] not in p.patterns:
                    p.patterns.append(data["pattern"])
                if len(p.patterns) == 6:
                    earn("Pattern Detective")
                if action == "inspect" and body.get("compare"):
                    earn("Forecast Explorer")
                if q.change or q.recent:
                    earn("Data Scientist")
                if result:
                    earn("Inventory Strategist")
                    if q.store not in p.stores:
                        p.stores.append(q.store)
                    if len(p.stores) >= 3:
                        earn("Regional Manager")
                    if (result["fill"] or 0) >= 95:
                        earn("Supply Chain Hero")
                    if q.mode == "Replay":
                        import numpy as np

                        s = data["series"]

                        def loss(k):
                            return (
                                np.mean((np.log1p(s[k]) - np.log1p(s["actual"])) ** 2)
                                ** 0.5
                            )

                        if loss("Selected") < 0.9 * loss("Last week"):
                            earn("Baseline Breaker")
                    if (
                        t.spoilage > 0
                        and result["waste"] < 0.02 * result["order"]
                        and (result["fill"] or 0) > 90
                    ):
                        earn("Waste Reducer")
                    if len(p.badges) >= 9:
                        earn("Forecast Master")
                    entry = dict(
                        scenario=q.model_dump(exclude={"recent"}),
                        terms=t.model_dump(),
                        **{k: v for k, v in result.items() if k != "days"},
                    )
                    p.history = ([entry] + p.history)[:30]
            if action in ["look", "inspect", "play"]:
                p.save()
        return JsonResponse(
            dict(
                name=request.user.username or "Guest",
                authenticated=request.user.is_authenticated,
                avatar=p.avatar,
                badges=p.badges,
                patterns=p.patterns,
                stores=p.stores,
                history=p.history,
                result=result,
            )
        )
    except HTTPException as exc:
        return error(exc.detail)
    except (ValidationError, ValueError, KeyError, TypeError):
        return error("Check your inputs and try again.")
