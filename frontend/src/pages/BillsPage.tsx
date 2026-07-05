import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  CalendarClock,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { listAccounts } from '@/api/accounts'
import {
  createBill,
  deleteBill,
  listBills,
  listOccurrences,
  payOccurrence,
  unpayOccurrence,
  updateBill,
} from '@/api/bills'
import type { Bill, BillOccurrence, BillPayload, BillRecurrence } from '@/api/bills'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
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

const RECURRENCES: BillRecurrence[] = ['monthly', 'yearly', 'once']

function BillForm({
  bill,
  currency,
  pending,
  onSubmit,
}: {
  bill: Bill | null
  currency: string
  pending: boolean
  onSubmit: (payload: BillPayload) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(bill?.name ?? '')
  const [amountCents, setAmountCents] = useState<number | null>(
    bill?.expected_amount_cents ?? null,
  )
  const [dueDay, setDueDay] = useState(bill ? String(bill.due_day) : '10')
  const [recurrence, setRecurrence] = useState<BillRecurrence>(bill?.recurrence ?? 'monthly')
  const [startMonth, setStartMonth] = useState(bill?.start_month ?? currentMonth())
  const [categoryId, setCategoryId] = useState(
    bill?.category_id ? String(bill.category_id) : 'none',
  )

  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })
  const categories = (categoriesQuery.data ?? []).filter(
    (category) => category.type === 'expense' && !category.archived,
  )

  const day = Number(dueDay)
  const valid =
    name.trim() &&
    amountCents !== null &&
    amountCents > 0 &&
    day >= 1 &&
    day <= 31 &&
    /^\d{4}-\d{2}$/.test(startMonth)

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        onSubmit({
          name: name.trim(),
          expected_amount_cents: amountCents ?? 0,
          due_day: day,
          recurrence,
          start_month: startMonth,
          category_id: categoryId === 'none' ? null : Number(categoryId),
        })
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="bill-name">{t('bills.name')}</Label>
        <Input
          id="bill-name"
          value={name}
          autoFocus
          placeholder={t('bills.namePlaceholder')}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="bill-amount">{t('bills.expectedAmount')}</Label>
          <MoneyInput
            id="bill-amount"
            valueCents={amountCents}
            onChangeCents={setAmountCents}
            currency={currency}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bill-due-day">{t('bills.dueDay')}</Label>
          <Input
            id="bill-due-day"
            type="number"
            min={1}
            max={31}
            value={dueDay}
            className="amount"
            onChange={(event) => setDueDay(event.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>{t('bills.recurrence')}</Label>
          <Select
            value={recurrence}
            onValueChange={(value) => setRecurrence(value as BillRecurrence)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RECURRENCES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`bills.recurrences.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bill-start">{t('bills.startMonth')}</Label>
          <Input
            id="bill-start"
            type="month"
            value={startMonth}
            onChange={(event) => setStartMonth(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t('transactions.category')}</Label>
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t('transactions.noCategory')}</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button type="submit" className="w-full" disabled={pending || !valid}>
        {t('common.save')}
      </Button>
    </form>
  )
}

function PayForm({
  occurrence,
  currency,
  pending,
  onSubmit,
}: {
  occurrence: BillOccurrence
  currency: string
  pending: boolean
  onSubmit: (payload: { account_id: number; amount_cents?: number; date?: string }) => void
}) {
  const { t } = useTranslation()
  const [accountId, setAccountId] = useState('')
  const [amountCents, setAmountCents] = useState<number | null>(occurrence.amount_cents)
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))

  const accountsQuery = useQuery({ queryKey: ['accounts'], queryFn: listAccounts })
  const accounts = (accountsQuery.data ?? []).filter((account) => !account.archived)
  const valid = accountId && amountCents !== null && amountCents > 0 && date

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        onSubmit({
          account_id: Number(accountId),
          amount_cents: amountCents ?? undefined,
          date,
        })
      }}
    >
      <p className="text-sm text-muted-foreground">
        {t('bills.payDescription', { name: occurrence.bill_name })}
      </p>

      <div className="space-y-1.5">
        <Label>{t('transactions.account')}</Label>
        <Select value={accountId} onValueChange={setAccountId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={t('transactions.selectAccount')} />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((account) => (
              <SelectItem key={account.id} value={String(account.id)}>
                {account.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="pay-amount">{t('transactions.amount')}</Label>
          <MoneyInput
            id="pay-amount"
            valueCents={amountCents}
            onChangeCents={setAmountCents}
            currency={currency}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pay-date">{t('transactions.date')}</Label>
          <Input
            id="pay-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={pending || !valid}>
        {t('bills.confirmPay')}
      </Button>
    </form>
  )
}

export function BillsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'BRL'
  const fmt = (cents: number) => formatCents(cents, currency, i18n.language)
  const today = format(new Date(), 'yyyy-MM-dd')

  const [month, setMonth] = useState(currentMonth)
  const [billEditor, setBillEditor] = useState<{ bill: Bill | null } | null>(null)
  const [paying, setPaying] = useState<BillOccurrence | null>(null)
  const [deleting, setDeleting] = useState<Bill | null>(null)
  const [justPaidId, setJustPaidId] = useState<number | null>(null)
  const [showBills, setShowBills] = useState(false)

  const occurrencesQuery = useQuery({
    queryKey: ['bill-occurrences', month],
    queryFn: () => listOccurrences(month),
  })
  const billsQuery = useQuery({ queryKey: ['bills'], queryFn: listBills })
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  const categoryOf = (id: number | null) =>
    categoriesQuery.data?.find((category) => category.id === id)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['bill-occurrences'] })
    queryClient.invalidateQueries({ queryKey: ['bills'] })
    queryClient.invalidateQueries({ queryKey: ['transactions'] })
    queryClient.invalidateQueries({ queryKey: ['accounts'] })
  }
  const notifyError = (error: unknown) =>
    toast.error(t([`errors.${errorCode(error)}`, 'errors.unknown_error']))

  const saveBillMutation = useMutation({
    mutationFn: (vars: { id?: number; payload: BillPayload }) =>
      vars.id ? updateBill(vars.id, vars.payload) : createBill(vars.payload),
    onSuccess: () => {
      invalidate()
      setBillEditor(null)
      toast.success(t('common.saved'))
    },
    onError: notifyError,
  })

  const deleteBillMutation = useMutation({
    mutationFn: (id: number) => deleteBill(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  const payMutation = useMutation({
    mutationFn: (vars: {
      id: number
      payload: { account_id: number; amount_cents?: number; date?: string }
    }) => payOccurrence(vars.id, vars.payload),
    onSuccess: (occurrence) => {
      invalidate()
      setPaying(null)
      setJustPaidId(occurrence.id)
    },
    onError: notifyError,
  })

  const unpayMutation = useMutation({
    mutationFn: (id: number) => unpayOccurrence(id),
    onSuccess: () => {
      setJustPaidId(null)
      invalidate()
    },
    onError: notifyError,
  })

  const occurrences = occurrencesQuery.data ?? []
  const totals = {
    expected: occurrences.reduce((sum, occ) => sum + occ.amount_cents, 0),
    paid: occurrences
      .filter((occ) => occ.status === 'paid')
      .reduce((sum, occ) => sum + occ.amount_cents, 0),
    overdue: occurrences
      .filter((occ) => occ.status === 'pending' && occ.due_date < today)
      .reduce((sum, occ) => sum + occ.amount_cents, 0),
  }
  const pendingTotal = totals.expected - totals.paid

  const bills = billsQuery.data ?? []

  return (
    <div>
      <PageHeader
        title={t('nav.bills')}
        actions={
          <Button onClick={() => setBillEditor({ bill: null })}>
            <Plus className="size-4" /> {t('bills.new')}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <MonthNavigator value={month} onChange={setMonth} />
        <button
          type="button"
          className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setShowBills((value) => !value)}
        >
          {t('bills.manage')} ({bills.length})
        </button>
      </div>

      {showBills ? (
        <div className="mb-6 rounded-lg border bg-card">
          <header className="border-b px-4 py-2.5 text-sm font-medium">
            {t('bills.registered')}
          </header>
          {bills.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              {t('bills.noneRegistered')}
            </p>
          ) : (
            <ul>
              {bills.map((bill) => (
                <li
                  key={bill.id}
                  className="flex items-center gap-3 border-b border-paper-line px-4 py-2 last:border-0"
                >
                  <span
                    className={cn(
                      'flex-1 truncate text-sm',
                      !bill.active && 'text-muted-foreground line-through',
                    )}
                  >
                    {bill.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t(`bills.recurrences.${bill.recurrence}`)} ·{' '}
                    {t('bills.dayShort', { day: bill.due_day })}
                  </span>
                  <span className="amount text-sm">{fmt(bill.expected_amount_cents)}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8">
                        <MoreVertical className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setBillEditor({ bill })}>
                        <Pencil className="size-4" /> {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          saveBillMutation.mutate({
                            id: bill.id,
                            payload: { active: !bill.active },
                          })
                        }
                      >
                        {bill.active ? t('bills.deactivate') : t('bills.activate')}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onClick={() => setDeleting(bill)}>
                        <Trash2 className="size-4" /> {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {occurrencesQuery.isLoading ? (
        <Skeleton className="h-72 rounded-lg" />
      ) : occurrences.length === 0 ? (
        <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
          <CalendarClock className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
            {t('bills.empty')}
          </p>
          <Button className="mt-5" onClick={() => setBillEditor({ bill: null })}>
            <Plus className="size-4" /> {t('bills.new')}
          </Button>
        </div>
      ) : (
        <>
          <div className="ruled mb-6 grid grid-cols-3 gap-4 rounded-lg border bg-card px-5 py-4">
            <div>
              <div className="text-[11px] tracking-[0.15em] text-muted-foreground uppercase">
                {t('bills.expected')}
              </div>
              <div className="amount mt-1 text-lg font-semibold sm:text-2xl">
                {fmt(totals.expected)}
              </div>
            </div>
            <div>
              <div className="text-[11px] tracking-[0.15em] text-muted-foreground uppercase">
                {t('bills.paid')}
              </div>
              <div className="amount mt-1 text-lg font-semibold text-income sm:text-2xl">
                {fmt(totals.paid)}
              </div>
            </div>
            <div>
              <div className="text-[11px] tracking-[0.15em] text-muted-foreground uppercase">
                {totals.overdue > 0 ? t('bills.overdue') : t('bills.pending')}
              </div>
              <div
                className={cn(
                  'amount mt-1 text-lg font-semibold sm:text-2xl',
                  totals.overdue > 0 ? 'text-expense' : 'text-warning',
                )}
              >
                {fmt(totals.overdue > 0 ? totals.overdue : pendingTotal)}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border bg-card">
            <ul>
              {occurrences.map((occurrence) => {
                const category = categoryOf(occurrence.category_id)
                const isOverdue =
                  occurrence.status === 'pending' && occurrence.due_date < today
                return (
                  <li
                    key={occurrence.id}
                    className="flex items-center gap-3 border-b border-paper-line px-4 py-3 last:border-0"
                  >
                    <span className="amount w-9 shrink-0 text-center text-xs text-muted-foreground">
                      {format(new Date(`${occurrence.due_date}T00:00:00`), 'dd/MM')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block truncate text-sm',
                          occurrence.status === 'paid' && 'text-muted-foreground',
                        )}
                      >
                        {occurrence.bill_name}
                      </span>
                      {category ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          <span
                            className="mr-1 inline-block size-2 rounded-full align-baseline"
                            style={{
                              backgroundColor: category.color ?? 'var(--muted-foreground)',
                            }}
                          />
                          {category.name}
                        </span>
                      ) : null}
                    </span>

                    {isOverdue ? (
                      <Badge className="bg-expense-soft text-expense border-transparent text-[10px]">
                        {t('bills.overdueBadge')}
                      </Badge>
                    ) : null}

                    <span
                      className={cn(
                        'amount shrink-0 text-sm',
                        occurrence.status === 'paid' && 'text-muted-foreground line-through',
                      )}
                    >
                      {fmt(occurrence.amount_cents)}
                    </span>

                    {occurrence.status === 'paid' ? (
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={cn(
                            'stamp px-1 text-xs',
                            occurrence.id !== justPaidId && '[animation:none]',
                          )}
                        >
                          {t('bills.paidStamp')}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          title={t('bills.undo')}
                          onClick={() => unpayMutation.mutate(occurrence.id)}
                        >
                          <Undo2 className="size-4" />
                        </Button>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0"
                        onClick={() => setPaying(occurrence)}
                      >
                        {t('bills.pay')}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </>
      )}

      <Dialog open={billEditor !== null} onOpenChange={(open) => !open && setBillEditor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{billEditor?.bill ? t('bills.edit') : t('bills.new')}</DialogTitle>
          </DialogHeader>
          {billEditor ? (
            <BillForm
              key={billEditor.bill?.id ?? 'new'}
              bill={billEditor.bill}
              currency={currency}
              pending={saveBillMutation.isPending}
              onSubmit={(payload) =>
                saveBillMutation.mutate({ id: billEditor.bill?.id, payload })
              }
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={paying !== null} onOpenChange={(open) => !open && setPaying(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('bills.payTitle')}</DialogTitle>
          </DialogHeader>
          {paying ? (
            <PayForm
              key={paying.id}
              occurrence={paying}
              currency={currency}
              pending={payMutation.isPending}
              onSubmit={(payload) => payMutation.mutate({ id: paying.id, payload })}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('bills.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('bills.deleteDescription', { name: deleting?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && deleteBillMutation.mutate(deleting.id)}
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
