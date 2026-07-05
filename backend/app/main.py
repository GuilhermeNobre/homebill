from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.routers import api_router

app = FastAPI(title="Homebill API", version="0.1.0")

app.include_router(api_router, prefix="/api/v1")

# Em produção (Docker) a API também serve o SPA buildado.
if settings.static_dir and settings.static_dir.is_dir():
    static_dir = settings.static_dir

    app.mount("/assets", StaticFiles(directory=static_dir / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str) -> FileResponse:
        candidate = static_dir / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(static_dir / "index.html")
