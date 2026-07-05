from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com"):
    data = register(client, email=email)
    return auth_headers(data["access_token"])


def expense_category(client, headers):
    categories = client.get("/api/v1/categories", headers=headers).json()
    return next(cat for cat in categories if cat["type"] == "expense")


def test_budget_upsert_and_progress(client):
    headers = make_user(client)
    category = expense_category(client, headers)
    account = client.post("/api/v1/accounts", json={"name": "C"}, headers=headers).json()

    created = client.put(
        "/api/v1/budgets",
        json={"category_id": category["id"], "monthly_limit_cents": 50000},
        headers=headers,
    )
    assert created.status_code == 200
    budget_id = created.json()["id"]

    # upsert atualiza em vez de duplicar
    updated = client.put(
        "/api/v1/budgets",
        json={"category_id": category["id"], "monthly_limit_cents": 60000},
        headers=headers,
    )
    assert updated.json()["id"] == budget_id
    assert updated.json()["monthly_limit_cents"] == 60000

    client.post(
        "/api/v1/transactions",
        json={
            "account_id": account["id"],
            "category_id": category["id"],
            "type": "expense",
            "amount_cents": 12000,
            "date": "2026-07-04",
            "description": "Gasto",
        },
        headers=headers,
    )

    listed = client.get("/api/v1/budgets?month=2026-07", headers=headers).json()
    assert len(listed) == 1
    assert listed[0]["spent_cents"] == 12000

    other_month = client.get("/api/v1/budgets?month=2026-06", headers=headers).json()
    assert other_month[0]["spent_cents"] == 0


def test_budget_requires_expense_category(client):
    headers = make_user(client)
    categories = client.get("/api/v1/categories", headers=headers).json()
    income = next(cat for cat in categories if cat["type"] == "income")

    response = client.put(
        "/api/v1/budgets",
        json={"category_id": income["id"], "monthly_limit_cents": 1000},
        headers=headers,
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "category_type_mismatch"


def test_budgets_isolated_between_users(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")
    category_a = expense_category(client, headers_a)

    budget = client.put(
        "/api/v1/budgets",
        json={"category_id": category_a["id"], "monthly_limit_cents": 1000},
        headers=headers_a,
    ).json()

    assert client.get("/api/v1/budgets?month=2026-07", headers=headers_b).json() == []
    assert (
        client.put(
            "/api/v1/budgets",
            json={"category_id": category_a["id"], "monthly_limit_cents": 1},
            headers=headers_b,
        ).status_code
        == 404
    )
    assert (
        client.delete(f"/api/v1/budgets/{budget['id']}", headers=headers_b).status_code
        == 404
    )
