# Importa todos os módulos de modelos para que o metadata do SQLAlchemy
# (e o autogenerate do Alembic) enxergue todas as tabelas.
from app.models.finance import Account, Bill, BillOccurrence, Budget, Category, Transaction
from app.models.user import User

__all__ = [
    "Account",
    "Bill",
    "BillOccurrence",
    "Budget",
    "Category",
    "Transaction",
    "User",
]
