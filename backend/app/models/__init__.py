# Importa todos os módulos de modelos para que o metadata do SQLAlchemy
# (e o autogenerate do Alembic) enxergue todas as tabelas.
from app.models.user import User

__all__ = ["User"]
