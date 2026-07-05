from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com"):
    data = register(client, email=email)
    return auth_headers(data["access_token"])


def test_dashboard_aggregates(client):
    headers = make_user(client)

    account = client.post(
        "/api/v1/accounts",
        json={"name": "Corrente", "initial_balance_cents": 100000},
        headers=headers,
    ).json()
    categories = client.get("/api/v1/categories", headers=headers).json()
    expense_cat = next(cat for cat in categories if cat["type"] == "expense")
    income_cat = next(cat for cat in categories if cat["type"] == "income")

    def tx(type_, amount, date, category_id=None):
        client.post(
            "/api/v1/transactions",
            json={
                "account_id": account["id"],
                "category_id": category_id,
                "type": type_,
                "amount_cents": amount,
                "date": date,
                "description": "x",
            },
            headers=headers,
        )

    tx("income", 500000, "2026-07-01", income_cat["id"])
    tx("expense", 120000, "2026-07-02", expense_cat["id"])
    tx("expense", 30000, "2026-07-03")  # sem categoria
    tx("expense", 99900, "2026-06-15", expense_cat["id"])  # mês anterior

    client.put(
        "/api/v1/budgets",
        json={"category_id": expense_cat["id"], "monthly_limit_cents": 200000},
        headers=headers,
    )
    client.post(
        "/api/v1/bills",
        json={
            "name": "Luz",
            "expected_amount_cents": 25000,
            "due_day": 20,
            "recurrence": "monthly",
            "start_month": "2026-01",
        },
        headers=headers,
    )

    data = client.get("/api/v1/dashboard?month=2026-07", headers=headers).json()

    assert data["total_balance_cents"] == 100000 + 500000 - 120000 - 30000 - 99900
    assert data["month_income_cents"] == 500000
    assert data["month_expense_cents"] == 150000

    assert len(data["history"]) == 6
    assert data["history"][-1]["month"] == "2026-07"
    assert data["history"][-2]["expense_cents"] == 99900

    amounts = {item["name"]: item["amount_cents"] for item in data["by_category"]}
    assert amounts[expense_cat["name"]] == 120000
    assert amounts[None] == 30000

    assert data["upcoming_bills"][0]["bill_name"] == "Luz"
    assert data["upcoming_bills"][0]["status"] == "pending"

    assert data["budgets"][0]["spent_cents"] == 120000
    assert len(data["recent_transactions"]) == 4


def test_dashboard_isolated(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")

    client.post(
        "/api/v1/accounts",
        json={"name": "A", "initial_balance_cents": 777},
        headers=headers_a,
    )

    data = client.get("/api/v1/dashboard?month=2026-07", headers=headers_b).json()
    assert data["total_balance_cents"] == 0
    assert data["accounts"] == []
