# Homebill

**Seu centro financeiro pessoal, na sua máquina.**

Homebill é um controlador financeiro open source que roda via webserver: registre suas contas bancárias, entradas e saídas, contas a pagar (água, luz, internet, aluguel…), orçamentos por categoria — e acompanhe tudo num dashboard com o seu saldo total.

> 🇺🇸 [English version](README.en.md)

## Status

🚧 Em desenvolvimento ativo (v1).

## Stack

- **Backend**: Python + FastAPI + SQLAlchemy + SQLite
- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Deploy**: Docker (container único)

## Desenvolvimento

Pré-requisitos: [uv](https://docs.astral.sh/uv/) e Node.js ≥ 20.

```bash
# API (terminal 1) — http://localhost:8000
make dev-back

# Frontend (terminal 2) — http://localhost:5173
make dev-front

# Testes e lint
make test
make lint
```

A documentação completa de instalação será publicada junto com a v1.

## Licença

[MIT](LICENSE)
