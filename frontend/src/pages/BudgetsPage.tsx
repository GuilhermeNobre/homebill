import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PiggyBank, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { deleteBudget, listBudgets, upsertBudget } from '@/api/budgets'
import type { Budget } from '@/api/budgets'
import { listCategories } from '@/api/categories'
import { MoneyInput } from '@/components/MoneyInput'
import { MonthNavigator, currentMonth } from '@/components/MonthNavigator'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { errorCode } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { formatCents } from '@/lib/money'
import { cn } from '@/lib/utils'

function progressColor(ratio: number): string {
  if (ratio >= 1) return 'bg-expense'
  if (ratio >= 0.75) return 'bg-warning'
  return 'bg-income'
}

export function BudgetsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'BRL'
  const fmt = (cents: number) => formatCents(cents, currency, i18n.language)

  const [month, setMonth] = useState(currentMonth)
  const [editing, setEditing] = useState<Budget | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [limitCents, setLimitCents] = useState<number | null>(null)

  const budgetsQuery = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => listBudgets(month),
  })
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  const budgets = budgetsQuery.data ?? []
  const categories = categoriesQuery.data ?? []
  const categoryOf = (id: number) => categories.find((category) => category.id === id)
  const available = categories.filter(
    (category) =>
      category.type === 'expense' &&
      !category.archived &&
      !budgets.some((budget) => budget.category_id === category.id),
  )

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['budgets'] })
  const notifyError = (error: unknown) =>
    toast.error(t([`errors.${errorCode(error)}`, 'errors.unknown_error']))

  const saveMutation = useMutation({
    mutationFn: (payload: { category_id: number; monthly_limit_cents: number }) =>
      upsertBudget(payload),
    onSuccess: () => {
      invalidate()
      setEditing(null)
      toast.success(t('common.saved'))
    },
    onError: notifyError,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteBudget(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  const openNew = () => {
    setCategoryId('')
    setLimitCents(null)
    setEditing('new')
  }
  const openEdit = (budget: Budget) => {
    setCategoryId(String(budget.category_id))
    setLimitCents(budget.monthly_limit_cents)
    setEditing(budget)
  }

  const valid = categoryId && limitCents !== null && limitCents > 0

  return (
    <div>
      <PageHeader
        title={t('nav.budgets')}
        actions={
          <Button onClick={openNew} disabled={available.length === 0 && budgets.length > 0}>
            <Plus className="size-4" /> {t('budgets.new')}
          </Button>
        }
      />

      <div className="mb-4">
        <MonthNavigator value={month} onChange={setMonth} />
      </div>

      {budgetsQuery.isLoading ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : budgets.length === 0 ? (
        <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
          <PiggyBank className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
            {t('budgets.empty')}
          </p>
          <Button className="mt-5" onClick={openNew}>
            <Plus className="size-4" /> {t('budgets.new')}
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <ul>
            {budgets.map((budget) => {
              const category = categoryOf(budget.category_id)
              const ratio =
                budget.monthly_limit_cents > 0
                  ? budget.spent_cents / budget.monthly_limit_cents
                  : 0
              return (
                <li
                  key={budget.id}
                  className="border-b border-paper-line px-4 py-3 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: category?.color ?? 'var(--muted-foreground)',
                      }}
                    />
                    <button
                      type="button"
                      className="flex-1 truncate text-left text-sm hover:underline"
                      onClick={() => openEdit(budget)}
                    >
                      {category?.name ?? '—'}
                    </button>
                    <span
                      className={cn(
                        'amount text-sm',
                        ratio >= 1 && 'font-medium text-expense',
                      )}
                    >
                      {fmt(budget.spent_cents)}
                      <span className="text-muted-foreground">
                        {' / '}
                        {fmt(budget.monthly_limit_cents)}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      onClick={() => setDeleting(budget)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <div className="mt-2 ml-5.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        progressColor(ratio),
                      )}
                      style={{ width: `${Math.min(ratio, 1) * 100}%` }}
                    />
                  </div>
                  {ratio >= 1 ? (
                    <p className="mt-1 ml-5.5 text-xs text-expense">
                      {t('budgets.exceeded', {
                        amount: fmt(budget.spent_cents - budget.monthly_limit_cents),
                      })}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editing === 'new' ? t('budgets.new') : t('budgets.edit')}
            </DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!valid) return
              saveMutation.mutate({
                category_id: Number(categoryId),
                monthly_limit_cents: limitCents ?? 0,
              })
            }}
          >
            <div className="space-y-1.5">
              <Label>{t('transactions.category')}</Label>
              <Select
                value={categoryId}
                onValueChange={setCategoryId}
                disabled={editing !== 'new'}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('budgets.selectCategory')} />
                </SelectTrigger>
                <SelectContent>
                  {(editing === 'new'
                    ? available
                    : categories.filter((c) => String(c.id) === categoryId)
                  ).map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget-limit">{t('budgets.monthlyLimit')}</Label>
              <MoneyInput
                id="budget-limit"
                valueCents={limitCents}
                onChangeCents={setLimitCents}
                currency={currency}
              />
            </div>
            <Button type="submit" className="w-full" disabled={saveMutation.isPending || !valid}>
              {t('common.save')}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('budgets.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('budgets.deleteDescription', {
                name: categoryOf(deleting?.category_id ?? -1)?.name ?? '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
