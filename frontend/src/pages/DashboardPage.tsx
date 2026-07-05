import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { ArrowDownLeft, ArrowUpRight, BookOpen, CalendarClock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { getDashboard } from '@/api/dashboard'
import type { CategorySpend } from '@/api/dashboard'
import { MonthNavigator, currentMonth } from '@/components/MonthNavigator'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth'
import { formatCents } from '@/lib/money'
import { cn } from '@/lib/utils'

/** Count-up sutil no saldo — momento de personalidade da caderneta. */
function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(target)
  const previous = useRef<number | null>(null)

  useEffect(() => {
    const from = previous.current ?? 0
    if (from === target) return
    const start = performance.now()
    let raf: number
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setValue(Math.round(from + (target - from) * eased))
      if (progress < 1) raf = requestAnimationFrame(tick)
      else previous.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])

  return value
}

function ChartTooltip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean
  payload?: { name?: string; value?: number; payload?: { fill?: string } }[]
  label?: string
  fmt: (cents: number) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-sm">
      {label ? <div className="mb-1 font-medium">{label}</div> : null}
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{entry.name}</span>
          <span className="amount">{fmt(entry.value ?? 0)}</span>
        </div>
      ))}
    </div>
  )
}

const SECTION = 'rounded-lg border bg-card'
const SECTION_TITLE =
  'text-[11px] tracking-[0.15em] text-muted-foreground uppercase'

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const currency = user?.currency ?? 'BRL'
  const dateLocale = i18n.language.startsWith('pt') ? ptBR : enUS
  const fmt = (cents: number) => formatCents(cents, currency, i18n.language)
  const today = format(new Date(), 'yyyy-MM-dd')

  const [month, setMonth] = useState(currentMonth)
  const dashboardQuery = useQuery({
    queryKey: ['dashboard', month],
    queryFn: () => getDashboard(month),
  })
  const data = dashboardQuery.data

  const animatedBalance = useCountUp(data?.total_balance_cents ?? 0)

  if (dashboardQuery.isLoading || !data) {
    return (
      <div>
        <div className="mb-6 flex items-center justify-between">
          <Skeleton className="h-9 w-40" />
        </div>
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-48 rounded-lg lg:col-span-7" />
          <Skeleton className="h-48 rounded-lg lg:col-span-5" />
          <Skeleton className="h-64 rounded-lg lg:col-span-7" />
          <Skeleton className="h-64 rounded-lg lg:col-span-5" />
        </div>
      </div>
    )
  }

  const monthTitle = format(new Date(`${month}-01T00:00:00`), 'MMMM yyyy', {
    locale: dateLocale,
  })
  const net = data.month_income_cents - data.month_expense_cents

  const historyData = data.history.map((item) => ({
    ...item,
    label: format(new Date(`${item.month}-01T00:00:00`), 'MMM', { locale: dateLocale }),
  }))

  const TOP = 5
  const topCategories = data.by_category.slice(0, TOP)
  const restTotal = data.by_category
    .slice(TOP)
    .reduce((sum, item) => sum + item.amount_cents, 0)
  const donutData: CategorySpend[] = [
    ...topCategories,
    ...(restTotal > 0
      ? [{ category_id: -1, name: t('dashboard.others'), color: null, amount_cents: restTotal }]
      : []),
  ]
  const donutColors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)']
  const colorFor = (item: CategorySpend, index: number) =>
    item.color ?? donutColors[index % donutColors.length]

  const pendingBills = data.upcoming_bills.filter((occ) => occ.status === 'pending')
  const isEmpty = data.accounts.length === 0

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight capitalize md:text-3xl">
            {monthTitle}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('dashboard.subtitle')}</p>
        </div>
        <MonthNavigator value={month} onChange={setMonth} />
      </header>

      {isEmpty ? (
        <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
          <BookOpen className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
          <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
            {t('dashboard.emptyHint')}
          </p>
          <Button asChild className="mt-5">
            <Link to="/accounts">{t('accounts.new')}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Saldo — peça central da caderneta */}
          <section className={cn(SECTION, 'ruled px-6 py-5 lg:col-span-7')}>
            <div className={SECTION_TITLE}>{t('dashboard.totalBalance')}</div>
            <div
              className={cn(
                'amount mt-2 text-4xl font-semibold md:text-5xl',
                data.total_balance_cents < 0 && 'text-expense',
              )}
            >
              {fmt(animatedBalance)}
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
              {data.accounts.map((account) => (
                <li key={account.id} className="flex items-center gap-2 text-sm">
                  <span
                    aria-hidden
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: account.color ?? 'var(--muted-foreground)' }}
                  />
                  <span className="text-muted-foreground">{account.name}</span>
                  <span
                    className={cn('amount', account.balance_cents < 0 && 'text-expense')}
                  >
                    {fmt(account.balance_cents)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Entradas × saídas do mês */}
          <section className={cn(SECTION, 'flex flex-col justify-between px-6 py-5 lg:col-span-5')}>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ArrowUpRight className="size-4 text-income" /> {t('dashboard.monthIncome')}
                </span>
                <span className="amount text-lg font-medium text-income">
                  {fmt(data.month_income_cents)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ArrowDownLeft className="size-4 text-expense" /> {t('dashboard.monthExpense')}
                </span>
                <span className="amount text-lg font-medium text-expense">
                  {fmt(data.month_expense_cents)}
                </span>
              </div>
            </div>
            <div className="mt-4 border-t border-paper-line pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t('dashboard.monthNet')}</span>
                <span
                  className={cn(
                    'amount text-xl font-semibold',
                    net > 0 && 'text-income',
                    net < 0 && 'text-expense',
                  )}
                >
                  {fmt(net)}
                </span>
              </div>
            </div>
          </section>

          {/* Histórico 6 meses */}
          <section className={cn(SECTION, 'px-5 py-4 lg:col-span-7')}>
            <div className="mb-3 flex items-center justify-between">
              <div className={SECTION_TITLE}>{t('dashboard.history')}</div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px]" style={{ background: 'var(--income-mark)' }} />
                  {t('transactions.income')}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px]" style={{ background: 'var(--expense-mark)' }} />
                  {t('transactions.expense')}
                </span>
              </div>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} barGap={2} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--paper-line)" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
                    tickFormatter={(value: number) =>
                      (value / 100).toLocaleString(i18n.language, {
                        notation: 'compact',
                        maximumFractionDigits: 1,
                      })
                    }
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--paper-line)', opacity: 0.4 }}
                    content={<ChartTooltip fmt={fmt} />}
                  />
                  <Bar
                    dataKey="income_cents"
                    name={t('transactions.income')}
                    fill="var(--income-mark)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="expense_cents"
                    name={t('transactions.expense')}
                    fill="var(--expense-mark)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Despesas por categoria */}
          <section className={cn(SECTION, 'px-5 py-4 lg:col-span-5')}>
            <div className={SECTION_TITLE}>{t('dashboard.byCategory')}</div>
            {donutData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {t('dashboard.noExpenses')}
              </p>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                <div className="relative h-44 w-44 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="amount_cents"
                        nameKey="name"
                        innerRadius="62%"
                        outerRadius="90%"
                        paddingAngle={2}
                        stroke="var(--card)"
                        strokeWidth={2}
                      >
                        {donutData.map((item, index) => (
                          <Cell key={index} fill={colorFor(item, index)} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip fmt={fmt} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="amount text-sm font-semibold">
                      {fmt(data.month_expense_cents)}
                    </span>
                  </div>
                </div>
                <ul className="min-w-0 flex-1 space-y-1.5">
                  {donutData.map((item, index) => (
                    <li key={index} className="flex items-center gap-2 text-xs">
                      <span
                        aria-hidden
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: colorFor(item, index) }}
                      />
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {item.name ?? t('dashboard.uncategorized')}
                      </span>
                      <span className="amount">{fmt(item.amount_cents)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Próximas contas a pagar */}
          <section className={cn(SECTION, 'px-5 py-4 lg:col-span-4')}>
            <div className="mb-3 flex items-center justify-between">
              <div className={SECTION_TITLE}>{t('dashboard.upcomingBills')}</div>
              <Link
                to="/bills"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                {t('dashboard.seeAll')}
              </Link>
            </div>
            {pendingBills.length === 0 ? (
              <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <CalendarClock className="size-4" strokeWidth={1.5} />
                {t('dashboard.noBills')}
              </p>
            ) : (
              <ul>
                {pendingBills.slice(0, 5).map((occurrence) => {
                  const overdue = occurrence.due_date < today
                  return (
                    <li
                      key={occurrence.id}
                      className="flex items-center gap-3 border-b border-paper-line py-2 text-sm last:border-0"
                    >
                      <span
                        className={cn(
                          'amount w-12 shrink-0 text-xs',
                          overdue ? 'font-medium text-expense' : 'text-muted-foreground',
                        )}
                      >
                        {format(new Date(`${occurrence.due_date}T00:00:00`), 'dd/MM')}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{occurrence.bill_name}</span>
                      <span className="amount text-xs">{fmt(occurrence.amount_cents)}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Orçamentos */}
          <section className={cn(SECTION, 'px-5 py-4 lg:col-span-4')}>
            <div className="mb-3 flex items-center justify-between">
              <div className={SECTION_TITLE}>{t('nav.budgets')}</div>
              <Link
                to="/budgets"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                {t('dashboard.seeAll')}
              </Link>
            </div>
            {data.budgets.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">{t('dashboard.noBudgets')}</p>
            ) : (
              <ul className="space-y-3">
                {data.budgets.slice(0, 5).map((budget) => {
                  const ratio =
                    budget.monthly_limit_cents > 0
                      ? budget.spent_cents / budget.monthly_limit_cents
                      : 0
                  const category = data.by_category.find(
                    (item) => item.category_id === budget.category_id,
                  )
                  return (
                    <li key={budget.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate text-muted-foreground">
                          {category?.name ?? t('dashboard.uncategorized')}
                        </span>
                        <span className="amount">
                          {Math.round(ratio * 100)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            ratio >= 1
                              ? 'bg-expense'
                              : ratio >= 0.75
                                ? 'bg-warning'
                                : 'bg-income',
                          )}
                          style={{ width: `${Math.min(ratio, 1) * 100}%` }}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Últimos lançamentos */}
          <section className={cn(SECTION, 'px-5 py-4 lg:col-span-4')}>
            <div className="mb-3 flex items-center justify-between">
              <div className={SECTION_TITLE}>{t('dashboard.recent')}</div>
              <Link
                to="/transactions"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                {t('dashboard.seeAll')}
              </Link>
            </div>
            {data.recent_transactions.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">{t('transactions.empty')}</p>
            ) : (
              <ul>
                {data.recent_transactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-center gap-3 border-b border-paper-line py-2 text-sm last:border-0"
                  >
                    <span className="amount w-12 shrink-0 text-xs text-muted-foreground">
                      {format(new Date(`${tx.date}T00:00:00`), 'dd/MM')}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{tx.description}</span>
                    <span
                      className={cn(
                        'amount text-xs',
                        tx.type === 'income' && 'text-income',
                        tx.type === 'expense' && 'text-expense',
                      )}
                    >
                      {tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : ''}
                      {fmt(tx.amount_cents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
