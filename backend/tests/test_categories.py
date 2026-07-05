from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com", **overrides):
    data = register(client, email=email, **overrides)
    return auth_headers(data["access_token"])


def test_default_categories_seeded_in_locale(client):
    headers_pt = make_user(client, "pt@a.com")
    names_pt = [c["name"] for c in client.get("/api/v1/categories", headers=headers_pt).json()]
    assert "Moradia" in names_pt
    assert "Salário" in names_pt

    headers_en = make_user(client, "en@a.com", locale="en")
    names_en = [c["name"] for c in client.get("/api/v1/categories", headers=headers_en).json()]
    assert "Housing" in names_en
    assert "Salary" in names_en


def test_category_crud(client):
    headers = make_user(client)

    created = client.post(
        "/api/v1/categories",
        json={"name": "Pets", "type": "expense", "color": "#6f9a7d"},
        headers=headers,
    )
    assert created.status_code == 201
    category = created.json()

    duplicate = client.post(
        "/api/v1/categories", json={"name": "Pets", "type": "expense"}, headers=headers
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "category_exists"

    renamed = client.patch(
        f"/api/v1/categories/{category['id']}", json={"name": "Bichos"}, headers=headers
    )
    assert renamed.status_code == 200

    deleted = client.delete(f"/api/v1/categories/{category['id']}", headers=headers)
    assert deleted.status_code == 204


def test_categories_isolated_between_users(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")

    category = client.post(
        "/api/v1/categories", json={"name": "Só minha", "type": "expense"}, headers=headers_a
    ).json()
    assert (
        client.delete(f"/api/v1/categories/{category['id']}", headers=headers_b).status_code
        == 404
    )
