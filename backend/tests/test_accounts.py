from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com"):
    data = register(client, email=email)
    return auth_headers(data["access_token"])


def test_account_crud_and_balance(client):
    headers = make_user(client)

    created = client.post(
        "/api/v1/accounts",
        json={"name": "Nubank", "type": "checking", "initial_balance_cents": 150000},
        headers=headers,
    )
    assert created.status_code == 201
    account = created.json()
    assert account["balance_cents"] == 150000

    listed = client.get("/api/v1/accounts", headers=headers).json()
    assert [item["name"] for item in listed] == ["Nubank"]

    updated = client.patch(
        f"/api/v1/accounts/{account['id']}",
        json={"name": "Nubank PJ", "color": "#47705b"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Nubank PJ"

    deleted = client.delete(f"/api/v1/accounts/{account['id']}", headers=headers)
    assert deleted.status_code == 204
    assert client.get("/api/v1/accounts", headers=headers).json() == []


def test_archived_accounts_filtered(client):
    headers = make_user(client)
    account = client.post(
        "/api/v1/accounts", json={"name": "Antiga"}, headers=headers
    ).json()
    client.patch(
        f"/api/v1/accounts/{account['id']}", json={"archived": True}, headers=headers
    )

    assert client.get("/api/v1/accounts", headers=headers).json() == []
    all_accounts = client.get(
        "/api/v1/accounts?include_archived=true", headers=headers
    ).json()
    assert len(all_accounts) == 1


def test_accounts_isolated_between_users(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")

    account = client.post(
        "/api/v1/accounts", json={"name": "Da pessoa A"}, headers=headers_a
    ).json()

    assert client.get("/api/v1/accounts", headers=headers_b).json() == []
    assert (
        client.patch(
            f"/api/v1/accounts/{account['id']}", json={"name": "hack"}, headers=headers_b
        ).status_code
        == 404
    )
    assert (
        client.delete(f"/api/v1/accounts/{account['id']}", headers=headers_b).status_code
        == 404
    )
