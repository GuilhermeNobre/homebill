from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="HOMEBILL_",
        env_file=(REPO_DIR / ".env", BACKEND_DIR / ".env"),
        extra="ignore",
    )

    secret_key: str = "dev-secret-nao-use-em-producao-troque-no-.env"
    data_dir: Path = REPO_DIR / "data"
    token_expire_days: int = 7
    allow_registration: bool = True
    # Caminho do build do frontend servido em produção (Docker)
    static_dir: Path | None = None

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.data_dir / 'homebill.db'}"


settings = Settings()
