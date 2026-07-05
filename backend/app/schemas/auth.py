from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Locale = Literal["pt-BR", "en"]


class RegisterRequest(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    locale: Locale = "pt-BR"
    currency: str = Field(default="BRL", pattern=r"^[A-Z]{3}$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    name: str
    locale: str
    currency: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UpdateMeRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    locale: Locale | None = None
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    current_password: str | None = None
    new_password: str | None = Field(default=None, min_length=8, max_length=128)


class AuthConfig(BaseModel):
    allow_registration: bool
