# Homebill

**Seu centro financeiro pessoal, na sua máquina.**

Homebill é um controlador financeiro open source que roda via webserver: registre suas contas bancárias, entradas e saídas, contas a pagar (água, luz, internet, aluguel…), orçamentos por categoria — e acompanhe tudo num dashboard com o seu saldo total. A interface é inspirada na caderneta de contas da casa: papel, verde-cédula e números em fonte mono.

> 🇺🇸 [English version](README.en.md)

## Funcionalidades (v1)

- **Multiusuário** — cada pessoa da casa tem login próprio e dados 100% isolados; o cadastro pode ser desativado depois que todos entrarem.
- **Contas bancárias** — corrente, poupança, dinheiro, investimento; saldo calculado a partir do saldo inicial + lançamentos.
- **Lançamentos** — receitas, despesas e transferências entre contas, com filtros por mês/conta/categoria/tipo/busca e exportação CSV.
- **Contas a pagar** — despesas fixas mensais, anuais ou únicas; a cada mês o Homebill gera as ocorrências e você quita com um clique (ganha um carimbo de PAGO).
- **Orçamentos** — teto mensal por categoria com barra de progresso.
- **Dashboard** — saldo total, entradas × saídas, gráfico de 6 meses, despesas por categoria, próximas contas e últimos lançamentos.
- **Extras** — modo escuro, pt-BR + inglês, moeda configurável por usuário.

## Instalação com Docker (recomendado)

Pré-requisito: Docker com o plugin compose.

```bash
git clone https://github.com/SEU-USUARIO/homebill.git
cd homebill

# Gere uma chave secreta própria
echo "HOMEBILL_SECRET_KEY=$(openssl rand -hex 32)" > .env

docker compose up --build -d
```

Acesse **http://localhost:8000**, crie seu usuário e pronto. O banco fica em `./data/homebill.db` — fazer backup é copiar esse diretório.

Depois que todos os usuários da casa estiverem criados, desative o cadastro público no `.env`:

```bash
HOMEBILL_ALLOW_REGISTRATION=false
```

e reinicie (`docker compose up -d`).

## Desenvolvimento

Pré-requisitos: [uv](https://docs.astral.sh/uv/) e Node.js ≥ 20.

```bash
# API (terminal 1) — http://localhost:8000
make migrate      # aplica as migrações (primeira vez)
make dev-back

# Frontend (terminal 2) — http://localhost:5173
cd frontend && npm install && cd ..
make dev-front

# Testes e lint
make test
make lint
```

### Dados de demonstração

```bash
# em desenvolvimento
cd backend && uv run python -m app.seed_demo

# rodando via Docker
docker compose exec homebill uv run --no-sync python -m app.seed_demo
```

Cria o usuário `demo@homebill.app` (senha `demo1234`) com contas, lançamentos, contas a pagar e orçamentos de exemplo.

## Configuração

Variáveis de ambiente (prefixo `HOMEBILL_`, veja `.env.example`):

| Variável | Padrão | Descrição |
|---|---|---|
| `HOMEBILL_SECRET_KEY` | (dev) | Chave que assina os tokens JWT — **troque em produção** |
| `HOMEBILL_ALLOW_REGISTRATION` | `true` | Permite criar novas contas de usuário |
| `HOMEBILL_DATA_DIR` | `./data` | Diretório do banco SQLite (`/data` no Docker) |
| `HOMEBILL_TOKEN_EXPIRE_DAYS` | `7` | Validade do login, em dias |

## Como o dinheiro é tratado

- Todo valor é um **inteiro em centavos** no banco e na API; a formatação acontece só na interface, conforme o idioma e a moeda do usuário.
- A moeda é **única por usuário** (padrão BRL) e serve para exibição: gastou US$ 5? Registre o valor que saiu da sua conta (ex.: R$ 25). Cotação automática está no roadmap da v2.
- Cartão de crédito na v1 é simplificado: o gasto entra como despesa comum (categoria "Cartão de crédito"). Fatura, fechamento e parcelas ficam para a v2.

## Roadmap (v2)

- Cartão de crédito com fatura, fechamento e parcelas
- Conversão de moeda com cotação automática (AwesomeAPI / PTAX)
- Importação OFX/CSV
- Notificações de vencimento

## Licença

[MIT](LICENSE)
