from fastapi import APIRouter

from app.routers import accounts, auth, bills, budgets, categories, dashboard, transactions

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(accounts.router)
api_router.include_router(categories.router)
api_router.include_router(transactions.router)
api_router.include_router(bills.router)
api_router.include_router(budgets.router)
api_router.include_router(dashboard.router)


@api_router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
