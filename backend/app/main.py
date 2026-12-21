"""FastAPI application entry point. Run: uvicorn app.main:app --reload"""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app import models  # noqa: F401  (registers tables)
from app.config import settings
from app.db import Base, engine, ensure_columns
from app.routers import announcements, auth, checkins, deleted, photos, reports, settings as settings_router, users, videos


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    ensure_columns(engine)
    os.makedirs(settings.uploads_dir, exist_ok=True)
    yield


app = FastAPI(title="HOP Church Portal API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


os.makedirs(settings.uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.uploads_dir, check_dir=False), name="uploads")
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(deleted.router)
app.include_router(settings_router.router)
app.include_router(checkins.router)
app.include_router(videos.router)
app.include_router(photos.router)
app.include_router(announcements.router)
app.include_router(reports.router)


@app.get("/health")
def health():
    return {"status": "ok"}
