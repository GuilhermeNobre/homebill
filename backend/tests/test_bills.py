from tests.test_auth import auth_headers, register


def make_user(client, email="a@a.com"):
    data = register(client, email=email)
    return auth_headers(data["access_token"])


def make_account(client, headers, name="Conta", initial=100000):
    return client.post(
        "/api/v1/accounts",
        json={"name": name, "initial_balance_cents": initial},
        headers=headers,
    ).json()


def make_bill(client, headers, **overrides):
    payload = {
        "name": "Aluguel",
        "expected_amount_cents": 150000,
        "due_day": 10,
        "recurrence": "monthly",
        "start_month": "2026-01",
    } | overrides
    return client.post("/api/v1/bills", json=payload, headers=headers)


def occurrences(client, headers, month):
    return client.get(f"/api/v1/bills/occurrences?month={month}", headers=headers).json()


def test_occurrences_generated_idempotently(client):
    headers = make_user(client)
    make_bill(client, headers)

    first = occurrences(client, headers, "2026-07")
    assert len(first) == 1
    assert first[0]["due_date"] == "2026-07-10"
    assert first[0]["amount_cents"] == 150000
    assert first[0]["status"] == "pending"

    again = occurrences(client, headers, "2026-07")
    assert len(again) == 1
    assert again[0]["id"] == first[0]["id"]


def test_due_day_clamped_to_month_end(client):
    headers = make_user(client)
    make_bill(client, headers, name="Cartão", due_day=31)

    occs = occurrences(client, headers, "2026-04")
    assert occs[0]["due_date"] == "2026-04-30"


def test_recurrence_rules(client):
    headers = make_user(client)
    make_bill(client, headers, name="Mensal")
    make_bill(client, headers, name="IPTU", recurrence="yearly", due_month=3)
    make_bill(client, headers, name="Única", recurrence="once", start_month="2026-05")

    march = {occ["bill_name"] for occ in occurrences(client, headers, "2026-03")}
    assert march == {"Mensal", "IPTU"}

    may = {occ["bill_name"] for occ in occurrences(client, headers, "2026-05")}
    assert may == {"Mensal", "Única"}

    before_start = occurrences(client, headers, "2025-12")
    assert before_start == []


def test_pay_and_unpay_flow(client):
    headers = make_user(client)
    account = make_account(client, headers)
    make_bill(client, headers, expected_amount_cents=50000)

    occ = occurrences(client, headers, "2026-07")[0]

    paid = client.post(
        f"/api/v1/bills/occurrences/{occ['id']}/pay",
        json={"account_id": account["id"], "amount_cents": 48000, "date": "2026-07-09"},
        headers=headers,
    )
    assert paid.status_code == 200
    body = paid.json()
    assert body["status"] == "paid"
    assert body["amount_cents"] == 48000
    assert body["transaction_id"] is not None

    balance = client.get("/api/v1/accounts", headers=headers).json()[0]["balance_cents"]
    assert balance == 100000 - 48000

    again = client.post(
        f"/api/v1/bills/occurrences/{occ['id']}/pay",
        json={"account_id": account["id"]},
        headers=headers,
    )
    assert again.status_code == 409
    assert again.json()["detail"] == "occurrence_already_paid"

    undone = client.post(
        f"/api/v1/bills/occurrences/{occ['id']}/unpay", headers=headers
    )
    assert undone.status_code == 200
    assert undone.json()["status"] == "pending"

    balance = client.get("/api/v1/accounts", headers=headers).json()[0]["balance_cents"]
    assert balance == 100000
    transactions = client.get("/api/v1/transactions", headers=headers).json()
    assert transactions["total"] == 0


def test_occurrence_edit_only_when_pending(client):
    headers = make_user(client)
    account = make_account(client, headers)
    make_bill(client, headers)
    occ = occurrences(client, headers, "2026-07")[0]

    edited = client.patch(
        f"/api/v1/bills/occurrences/{occ['id']}",
        json={"amount_cents": 160000, "due_date": "2026-07-15"},
        headers=headers,
    )
    assert edited.status_code == 200
    assert edited.json()["amount_cents"] == 160000

    client.post(
        f"/api/v1/bills/occurrences/{occ['id']}/pay",
        json={"account_id": account["id"]},
        headers=headers,
    )
    blocked = client.patch(
        f"/api/v1/bills/occurrences/{occ['id']}",
        json={"amount_cents": 1},
        headers=headers,
    )
    assert blocked.status_code == 409


def test_bills_isolated_between_users(client):
    headers_a = make_user(client, "a@a.com")
    headers_b = make_user(client, "b@b.com")
    account_b = make_account(client, headers_b)

    make_bill(client, headers_a)
    occ = occurrences(client, headers_a, "2026-07")[0]

    assert occurrences(client, headers_b, "2026-07") == []
    assert (
        client.post(
            f"/api/v1/bills/occurrences/{occ['id']}/pay",
            json={"account_id": account_b["id"]},
            headers=headers_b,
        ).status_code
        == 404
    )
