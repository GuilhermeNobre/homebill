from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com"):
    data = register(client, email=email)
    return auth_headers(data["access_token"])


def make_account(client, headers, name="Conta", initial=0):
    return client.post(
        "/api/v1/accounts",
        json={"name": name, "initial_balance_cents": initial},
        headers=headers,
    ).json()


def get_category(client, headers, type_="expense"):
    categories = client.get("/api/v1/categories", headers=headers).json()
    return next(cat for cat in categories if cat["type"] == type_)


def add_tx(client, headers, **overrides):
    payload = {
        "account_id": None,
        "type": "expense",
        "amount_cents": 1000,
        "date": "2026-07-05",
        "description": "Teste",
    } | overrides
    return client.post("/api/v1/transactions", json=payload, headers=headers)


def test_transaction_crud_and_balance(client):
    headers = make_user(client)
    account = make_account(client, headers, initial=100000)
    category = get_category(client, headers, "expense")

    created = add_tx(
        client,
        headers,
        account_id=account["id"],
        category_id=category["id"],
        amount_cents=2500,
        description="Mercado",
    )
    assert created.status_code == 201
    tx = created.json()

    add_tx(
        client,
        headers,
        account_id=account["id"],
        type="income",
        category_id=get_category(client, headers, "income")["id"],
        amount_cents=50000,
        description="Salário",
    )

    balance = client.get("/api/v1/accounts", headers=headers).json()[0]["balance_cents"]
    assert balance == 100000 - 2500 + 50000

    updated = client.patch(
        f"/api/v1/transactions/{tx['id']}",
        json={"amount_cents": 3000},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["amount_cents"] == 3000

    deleted = client.delete(f"/api/v1/transactions/{tx['id']}", headers=headers)
    assert deleted.status_code == 204
    balance = client.get("/api/v1/accounts", headers=headers).json()[0]["balance_cents"]
    assert balance == 150000


def test_transfer_moves_between_accounts(client):
    headers = make_user(client)
    origin = make_account(client, headers, "Origem", initial=10000)
    dest = make_account(client, headers, "Destino", initial=0)

    response = add_tx(
        client,
        headers,
        account_id=origin["id"],
        type="transfer",
        transfer_account_id=dest["id"],
        amount_cents=4000,
        description="Guardando",
    )
    assert response.status_code == 201
    assert response.json()["category_id"] is None

    accounts = {
        acc["name"]: acc["balance_cents"]
        for acc in client.get("/api/v1/accounts", headers=headers).json()
    }
    assert accounts == {"Origem": 6000, "Destino": 4000}


def test_transfer_validation(client):
    headers = make_user(client)
    account = make_account(client, headers)

    missing = add_tx(client, headers, account_id=account["id"], type="transfer")
    assert missing.status_code == 400
    assert missing.json()["detail"] == "invalid_transfer_account"

    same = add_tx(
        client,
        headers,
        account_id=account["id"],
        type="transfer",
        transfer_account_id=account["id"],
    )
    assert same.status_code == 400


def test_category_type_mismatch(client):
    headers = make_user(client)
    account = make_account(client, headers)
    income_cat = get_category(client, headers, "income")

    response = add_tx(
        client, headers, account_id=account["id"], category_id=income_cat["id"]
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "category_type_mismatch"


def test_filters_and_pagination(client):
    headers = make_user(client)
    account = make_account(client, headers)
    other = make_account(client, headers, "Outra")

    add_tx(client, headers, account_id=account["id"], date="2026-06-15", description="Junho")
    add_tx(client, headers, account_id=account["id"], date="2026-07-01", description="Aluguel")
    add_tx(client, headers, account_id=other["id"], date="2026-07-02", description="Luz")

    july = client.get("/api/v1/transactions?month=2026-07", headers=headers).json()
    assert july["total"] == 2
    assert [item["description"] for item in july["items"]] == ["Luz", "Aluguel"]

    by_account = client.get(
        f"/api/v1/transactions?account_id={other['id']}", headers=headers
    ).json()
    assert by_account["total"] == 1

    search = client.get("/api/v1/transactions?q=alu", headers=headers).json()
    assert search["total"] == 1
    assert search["items"][0]["description"] == "Aluguel"

    paged = client.get(
        "/api/v1/transactions?page=2&page_size=2", headers=headers
    ).json()
    assert paged["total"] == 3
    assert len(paged["items"]) == 1


def test_account_delete_blocked_with_transactions(client):
    headers = make_user(client)
    account = make_account(client, headers)
    add_tx(client, headers, account_id=account["id"])

    response = client.delete(f"/api/v1/accounts/{account['id']}", headers=headers)
    assert response.status_code == 409
    assert response.json()["detail"] == "account_has_transactions"


def test_transactions_isolated_between_users(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")
    account_a = make_account(client, headers_a)
    account_b = make_account(client, headers_b)

    tx = add_tx(client, headers_a, account_id=account_a["id"]).json()

    stolen = add_tx(client, headers_b, account_id=account_a["id"])
    assert stolen.status_code == 404

    assert client.get("/api/v1/transactions", headers=headers_b).json()["total"] == 0
    assert (
        client.patch(
            f"/api/v1/transactions/{tx['id']}",
            json={"description": "hack"},
            headers=headers_b,
        ).status_code
        == 404
    )

    cross_transfer = add_tx(
        client,
        headers_b,
        account_id=account_b["id"],
        type="transfer",
        transfer_account_id=account_a["id"],
    )
    assert cross_transfer.status_code == 404


def test_csv_export(client):
    headers = make_user(client)  # locale padrão pt-BR
    account = make_account(client, headers, "Carteira")
    add_tx(
        client,
        headers,
        account_id=account["id"],
        amount_cents=12345,
        date="2026-07-03",
        description="Feira",
    )

    response = client.get("/api/v1/transactions/export?month=2026-07", headers=headers)
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    body = response.text
    assert body.startswith("\ufeff")
    assert "data;tipo;descricao" in body
    assert "Feira" in body
    assert "123,45" in body
