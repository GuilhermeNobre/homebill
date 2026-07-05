import pytest

from app.config import settings

REGISTER = {
    "email": "gui@example.com",
    "name": "Gui",
    "password": "senha-muito-segura",
}


def register(client, **overrides):
    payload = {**REGISTER, **overrides}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_and_me(client):
    data = register(client)
    assert data["user"]["email"] == "gui@example.com"
    assert data["user"]["locale"] == "pt-BR"
    assert data["user"]["currency"] == "BRL"

    me = client.get("/api/v1/auth/me", headers=auth_headers(data["access_token"]))
    assert me.status_code == 200
    assert me.json()["name"] == "Gui"


def test_register_duplicate_email(client):
    register(client)
    response = client.post("/api/v1/auth/register", json=REGISTER)
    assert response.status_code == 409
    assert response.json()["detail"] == "email_already_registered"


def test_register_disabled(client, monkeypatch):
    monkeypatch.setattr(settings, "allow_registration", False)
    response = client.post("/api/v1/auth/register", json=REGISTER)
    assert response.status_code == 403
    assert response.json()["detail"] == "registration_disabled"


def test_login(client):
    register(client)
    ok = client.post(
        "/api/v1/auth/login",
        json={"email": "GUI@example.com", "password": REGISTER["password"]},
    )
    assert ok.status_code == 200
    assert ok.json()["user"]["name"] == "Gui"

    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "gui@example.com", "password": "senha-errada-123"},
    )
    assert bad.status_code == 401
    assert bad.json()["detail"] == "invalid_credentials"


def test_me_requires_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    bad = client.get("/api/v1/auth/me", headers=auth_headers("token-invalido"))
    assert bad.status_code == 401


@pytest.mark.parametrize(
    ("field", "value"),
    [("name", "Guilherme"), ("locale", "en"), ("currency", "USD")],
)
def test_update_profile(client, field, value):
    token = register(client)["access_token"]
    response = client.patch(
        "/api/v1/auth/me", json={field: value}, headers=auth_headers(token)
    )
    assert response.status_code == 200
    assert response.json()[field] == value


def test_change_password(client):
    token = register(client)["access_token"]

    wrong = client.patch(
        "/api/v1/auth/me",
        json={"current_password": "nao-e-essa", "new_password": "nova-senha-segura"},
        headers=auth_headers(token),
    )
    assert wrong.status_code == 400
    assert wrong.json()["detail"] == "invalid_current_password"

    ok = client.patch(
        "/api/v1/auth/me",
        json={"current_password": REGISTER["password"], "new_password": "nova-senha-segura"},
        headers=auth_headers(token),
    )
    assert ok.status_code == 200

    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": REGISTER["email"], "password": "nova-senha-segura"},
    )
    assert relogin.status_code == 200
