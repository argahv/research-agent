"""FastAPI application."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from app.core.tracing import configure_langsmith_env, emit_tracing_startup_log

_TRACING_STATUS = configure_langsmith_env()

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.api.v1 import admin as admin_routes  # noqa: E402
from app.api.v1 import research as research_routes  # noqa: E402
from app.storage.db import get_engine  # noqa: E402
from app.storage.models import Base  # noqa: E402


@asynccontextmanager
async def lifespan(_app: FastAPI):
    root = logging.getLogger()
    if not root.handlers:
        logging.basicConfig(level=logging.INFO)
    emit_tracing_startup_log(_TRACING_STATUS)
    Path("data").mkdir(parents=True, exist_ok=True)
    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(title="AI Research Agent", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(research_routes.router, prefix="/v1")
app.include_router(admin_routes.router, prefix="/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}
