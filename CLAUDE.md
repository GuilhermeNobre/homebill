# Homebill — instruções para o Claude

Centro financeiro pessoal open source (webserver). Projeto pessoal do Gui, planejado em 2026-07-04.
Plano completo original: `~/.claude/plans/vamos-la-claude-fable-steady-aho.md`.

## Comunicação

- Responder SEMPRE em português brasileiro.
- Commits em português, mensagem curta no imperativo + bullets; commit por etapa concluída.

## Decisões de produto (do usuário — NÃO mudar sem perguntar)

- **Multiusuário**: registro + login JWT; dados 100% isolados por usuário; `HOMEBILL_ALLOW_REGISTRATION` desativa cadastro.
- **Cartão de crédito simplificado no v1**: gasto de cartão = despesa comum (categoria "Cartão de crédito"). Fatura/fechamento/parcelas ficam para a **v2**.
- **Moeda única por usuário**: a moeda (padrão BRL) é só formatação; todo valor é registrado já convertido manualmente (ex.: US$ 5 → registra R$ 25). Cotação automática via API aberta (AwesomeAPI/PTAX) fica para a **v2**.
- **i18n desde o início**: pt-BR e en via react-i18next; backend retorna erros como **códigos** (`detail: "invalid_credentials"`) e o front traduz em `errors.*`.
- **Extras do v1**: orçamento por categoria, Docker, dark mode, export CSV.

## Direção de design — "caderneta de contas" (OBRIGATÓRIA)

O usuário exige UI única, **nada de "site genérico de IA"** (proibido: gradiente roxo/índigo, glassmorphism, emoji como ícone, shadcn default com Inter, hero centralizado, cards clonados).

- Conceito: livro-caixa doméstico brasileiro como interface editorial.
- Fontes: **Fraunces** (display/títulos/saldo), **Instrument Sans** (UI), **IBM Plex Mono** (valores — classe `amount`).
- Paleta (CSS vars em `frontend/src/index.css`): papel/verde-cédula no claro, carvão-esverdeado no escuro; entrada = `--income` (verde), saída = `--expense` (ferrugem); capa = `--notebook`.
- Utilitários próprios: `amount` (mono tabular), `ruled` (pauta de caderno), `margin-rule` (linha vermelha de margem — usada na sidebar).
- Momentos de personalidade: carimbo "PAGO" animado ao quitar conta (Etapa 5), count-up no saldo do dashboard (Etapa 7), estados vazios com `ruled` + ícone lucide traço fino.
- Grid do dashboard: editorial e **assimétrico** (saldo como peça central), nunca 4 cards iguais.
- Antes de criar gráficos (Etapa 7): carregar a skill `dataviz` e usar as vars `--chart-1..5`.

## Stack e convenções

- **Dinheiro é SEMPRE inteiro em centavos** (banco, API, estado). Formatação só na borda: `formatCents()` em `frontend/src/lib/money.ts` com `user.currency` + `i18n.language`.
- Backend: FastAPI + SQLAlchemy 2 (sync) + SQLite (WAL, FK ON) + Alembic (`render_as_batch`); Pydantic v2; PyJWT + pwdlib/Argon2; uv; ruff (linha 100); pytest (httpx2).
  - Tipos (conta/categoria/lançamento) são **strings** no banco, validadas por `Literal` nos schemas.
  - Ownership: TODA query filtra `user_id`; helper `get_owned()` em `app/services/crud.py` → 404 `not_found`.
  - Deps FastAPI: `CurrentUser`/`DbSession` em `app/deps.py`.
  - Fluxo de migração: editar models → `uv run alembic revision --autogenerate -m "..."` → `upgrade head`.
- Frontend: Vite 8 + React 19 + TS 6 (strict, `erasableSyntaxOnly` — sem enums/parameter properties!) + Tailwind v4 + shadcn (radix) + TanStack Query + react-router v8 (imports de `'react-router'`) + RHF + zod 4 (`z.email()`).
  - Alias `@/` → `src/`. Proxy dev `/api` → `localhost:8000`.
  - Query keys: `['accounts']`, `['categories']`, `['auth','config']`… invalidar após mutações.
  - Toasts via sonner; erros de API: `errorCode(e)` de `@/lib/api` → `t(['errors.<code>', 'errors.unknown_error'])`.
  - i18n: TODAS as strings via `t()` em `src/locales/pt-BR.json` + `en.json` (manter os dois espelhados).
- Testes/lint: `cd backend && uv run pytest && uv run ruff check app tests`; `cd frontend && npm run build && npm run lint`.
- Dev: `make dev-back` (:8000) + `make dev-front` (:5173). Banco dev: `data/homebill.db`.

## Modelo de dados (tabelas em `backend/app/models/`)

- `users` (email, name, password_hash, locale, currency)
- `accounts` (name, type checking|savings|cash|investment|other, initial_balance_cents, color, archived) — saldo é CALCULADO: inicial + Σ efeitos (`app/services/balances.py`)
- `categories` (name, type income|expense, color, archived; únicas por user+name+type; seeds no registro em `app/services/seed.py`)
- `transactions` (account_id, category_id nullable, type income|expense|transfer, amount_cents>0, date, description, transfer_account_id = destino da transferência)
- `bills` (name, category_id, expected_amount_cents, due_day 1-31, recurrence monthly|yearly|once, due_month p/ yearly, start_month "YYYY-MM", active)
- `bill_occurrences` (bill_id, reference_month "YYYY-MM" único por bill, due_date, amount_cents, status pending|paid, transaction_id) — geradas sob demanda/idempotente ao consultar o mês; pagar cria transação de despesa e vincula; desfazer remove
- `budgets` (category_id único por user, monthly_limit_cents) — progresso = Σ despesas da categoria no mês / limite

## Status das etapas (ATUALIZAR AQUI ao concluir cada uma)

1. ✅ Scaffold (commit `1829bf3`)
2. ✅ Auth multiusuário + telas login/registro/ajustes (commit `ede62d6`)
3. ✅ Contas + categorias: CRUD + seeds + saldo calculado (16 testes ok, migração `71cd9a3ebb74`); AccountsPage/CategoriesPage + i18n + rotas.
4. ✅ Lançamentos: CRUD + filtros (mês/conta/categoria/tipo/busca) + paginação; transferências; export CSV (BOM, `;` + vírgula se pt-BR); TransactionsPage com navegador de mês + tabs no form; 24 testes.
5. ✅ Contas a pagar: CRUD bills + ocorrências idempotentes (`app/services/bills.py`, due_day ajustado ao fim do mês); pagar cria transação vinculada / desfazer remove; BillsPage mensal (previsto/pago/pendente-atrasado) + carimbo PAGO (`stamp` no index.css); 30 testes.
6. ✅ Orçamentos: PUT upsert por categoria (só expense) + `spent_by_category()` em `routers/budgets.py`; BudgetsPage com barras verde→âmbar(75%)→ferrugem(100%); 33 testes.
7. ✅ Dashboard: GET /dashboard?month= agregado (saldo, fluxo do mês, por categoria, histórico 6m, contas, orçamentos, recentes); DashboardPage com grid assimétrico, count-up no saldo, barras + donut Recharts. Cores de marca de gráfico validadas pela skill dataviz: `--income-mark`/`--expense-mark` no index.css (todas as checagens PASS nos 2 modos — não trocar sem revalidar); 35 testes.
8. ✅ Docker (multi-stage node→uv/python, imagem testada: migra + serve SPA + API) + compose com volume ./data + seed demo (`make seed-demo`, demo@homebill.app/demo1234, e-mail `.local` é rejeitado pelo EmailStr!) + READMEs completos + locales espelhados (checagem automática de paridade: 181 chaves).

**v1 COMPLETA** — todas as 8 etapas entregues. Próximos passos = roadmap v2 (fatura de cartão, cotação automática, import OFX/CSV, notificações).

## Verificação de cada etapa

Backend com testes (pytest) + smoke test real quando fizer sentido (uvicorn em porta alta + curl, com `HOMEBILL_DATA_DIR` temporário — lembrar de rodar `alembic upgrade head` nesse dir antes). Frontend: `npm run build` + conferir visual nos dois temas/idiomas quando possível.
