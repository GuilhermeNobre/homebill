from sqlalchemy.orm import Session

from app.models.finance import Category
from app.models.user import User

DEFAULT_CATEGORIES: dict[str, dict[str, list[tuple[str, str]]]] = {
    "pt-BR": {
        "expense": [
            ("Moradia", "#c07a56"),
            ("Alimentação", "#c99a3c"),
            ("Transporte", "#4e7d8c"),
            ("Saúde", "#6f9a7d"),
            ("Lazer", "#7d5f78"),
            ("Educação", "#47705b"),
            ("Assinaturas", "#857f72"),
            ("Cartão de crédito", "#b25f43"),
            ("Outros", "#8a6d4f"),
        ],
        "income": [
            ("Salário", "#47705b"),
            ("Freelance", "#4e7d8c"),
            ("Investimentos", "#c99a3c"),
            ("Outros", "#857f72"),
        ],
    },
    "en": {
        "expense": [
            ("Housing", "#c07a56"),
            ("Food", "#c99a3c"),
            ("Transport", "#4e7d8c"),
            ("Health", "#6f9a7d"),
            ("Leisure", "#7d5f78"),
            ("Education", "#47705b"),
            ("Subscriptions", "#857f72"),
            ("Credit card", "#b25f43"),
            ("Other", "#8a6d4f"),
        ],
        "income": [
            ("Salary", "#47705b"),
            ("Freelance", "#4e7d8c"),
            ("Investments", "#c99a3c"),
            ("Other", "#857f72"),
        ],
    },
}


def seed_default_categories(db: Session, user: User) -> None:
    """Cria as categorias padrão no idioma do usuário (chamado no registro)."""
    catalog = DEFAULT_CATEGORIES.get(user.locale, DEFAULT_CATEGORIES["pt-BR"])
    for category_type, entries in catalog.items():
        for name, color in entries:
            db.add(
                Category(user_id=user.id, name=name, type=category_type, color=color)
            )
