import os
from pathlib import Path

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
from django.core.asgi import get_asgi_application
from django.contrib import admin
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

django = get_asgi_application()
from forecast import router
from regions import router as region_router
from report import router as report_router

from api_docs import install_docs

import asyncio
from contextlib import asynccontextmanager, suppress
from game.accuracy import scheduler


@asynccontextmanager
async def lifespan(app):
    if os.getenv("EXTERNAL_SCHEDULE") == "1":
        yield
        return
    task = asyncio.create_task(scheduler())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(lifespan=lifespan,title="Favorita World", version="1.0", docs_url=None)
@app.get("/healthz", include_in_schema=False)
def health():
    # Frequent platform probes must allow the external free database to sleep.
    if os.getenv("EXTERNAL_SCHEDULE") == "1":
        return {"status":"ok"}
    from django.db import connection
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return {"status":"ok"}


from fastapi import Header, HTTPException
from secrets import compare_digest


@app.post("/internal/daily", include_in_schema=False)
def daily(authorization: str = Header(default="")):
    from game.accuracy import run_batch
    token = os.getenv("DAILY_TOKEN", "")
    if len(token)<32 or not compare_digest(authorization.encode(), ("Bearer "+token).encode()):
        raise HTTPException(403,"Scheduler access required")
    if run_batch():
        raise HTTPException(503,"Some forecasts need a retry")
    return {"status":"complete"}


app.include_router(router)
app.include_router(region_router)
app.include_router(report_router)
install_docs(app)
assets = Path(__file__).parent.parent / "frontend/dist"
app.mount("/static", StaticFiles(directory=Path(admin.__file__).parent / "static"))
if assets.is_dir():
    # Dispatch account and admin URLs to Django and the built client to static files.
    client = StaticFiles(directory=assets, html=True)

    async def site(scope, receive, send):
        target = (
            django if scope["path"].startswith(("/admin", "/api/profile", "/api/inventory")) else client
        )
        await target(scope, receive, send)

    app.mount("/", site)
else:
    app.mount("/", django)
