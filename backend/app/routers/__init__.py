from fastapi import APIRouter

from app.routers import auth

api_router = APIRouter()
api_router.include_router(auth.router)


@api_router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
