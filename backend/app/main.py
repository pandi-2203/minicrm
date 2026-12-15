from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database.session import Base, engine
from app.models.user import User  # noqa: F401 - register model metadata
from app.routes.auth import router as auth_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate()
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="MiniCRM Auth API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", settings.CSRF_HEADER_NAME],
)

app.include_router(auth_router)
