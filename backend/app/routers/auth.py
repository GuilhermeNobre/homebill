from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.config import settings
from app.deps import CurrentUser, DbSession
from app.models.user import User
from app.schemas.auth import (
    AuthConfig,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UpdateMeRequest,
    UserOut,
)
from app.security import create_access_token, hash_password, verify_password
from app.services.seed import seed_default_categories

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/config", response_model=AuthConfig)
def auth_config() -> AuthConfig:
    return AuthConfig(allow_registration=settings.allow_registration)


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(payload: RegisterRequest, db: DbSession) -> TokenResponse:
    if not settings.allow_registration:
        raise HTTPException(status_code=403, detail="registration_disabled")

    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="email_already_registered")

    user = User(
        email=email,
        name=payload.name.strip(),
        password_hash=hash_password(payload.password),
        locale=payload.locale,
        currency=payload.currency,
    )
    db.add(user)
    db.flush()
    seed_default_categories(db, user)
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(user.id),
        user=UserOut.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: DbSession) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="invalid_credentials")

    return TokenResponse(
        access_token=create_access_token(user.id),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def me(current_user: CurrentUser) -> User:
    return current_user


@router.patch("/me", response_model=UserOut)
def update_me(payload: UpdateMeRequest, current_user: CurrentUser, db: DbSession) -> User:
    if payload.new_password is not None:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.password_hash
        ):
            raise HTTPException(status_code=400, detail="invalid_current_password")
        current_user.password_hash = hash_password(payload.new_password)

    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.locale is not None:
        current_user.locale = payload.locale
    if payload.currency is not None:
        current_user.currency = payload.currency

    db.commit()
    db.refresh(current_user)
    return current_user
