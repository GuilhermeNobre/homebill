import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Download,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { listAccounts } from '@/api/accounts'
import { listCategories } from '@/api/categories'
import {
  createTransaction,
  deleteTransaction,
  downloadTransactionsCsv,
  listTransactions,
  updateTransaction,
} from '@/api/transactions'
import type { Transaction, TransactionPayload, TransactionType } from '@/api/transactions'
import { MoneyInput } from '@/components/MoneyInput'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { errorCode } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { formatCents } from '@/lib/money'

const PAGE_SIZE = 50

function currentMonth(): string {
  return format(new Date(), 'yyyy-MM')
}

function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number)
  const shifted = new Date(year, mon - 1 + delta, 1)
  return format(shifted, 'yyyy-MM')
}

interface FormState {
  type: TransactionType
  transaction: Transaction | null
}

function TransactionForm({
  state,
  currency,
  pending,
  onSubmit,
}: {
  state: FormState
  currency: string
  pending: boolean
  onSubmit: (payload: TransactionPayload) => void
}) {
  const { t } = useTranslation()
  const tx = state.transaction
  const [type, setType] = useState<TransactionType>(state.type)
  const [description, setDescription] = useState(tx?.description ?? '')
  const [amountCents, setAmountCents] = useState<number | null>(tx?.amount_cents ?? null)
  const [date, setDate] = useState(tx?.date ?? format(new Date(), 'yyyy-MM-dd'))
  const [accountId, setAccountId] = useState<string>(tx ? String(tx.account_id) : '')
  const [categoryId, setCategoryId] = useState<string>(
    tx?.category_id ? String(tx.category_id) : 'none',
  )
  const [transferAccountId, setTransferAccountId] = useState<string>(
    tx?.transfer_account_id ? String(tx.transfer_account_id) : '',
  )

  const accountsQuery = useQuery({ queryKey: ['accounts'], queryFn: listAccounts })
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })
  const accounts = (accountsQuery.data ?? []).filter((account) => !account.archived)
  const categories = (categoriesQuery.data ?? []).filter(
    (category) => !category.archived && category.type === type,
  )

  const valid =
    description.trim() &&
    amountCents !== null &&
    amountCents > 0 &&
    accountId &&
    date &&
    (type !== 'transfer' || (transferAccountId && transferAccountId !== accountId))

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid) return
        onSubmit({
          type,
          description: description.trim(),
          amount_cents: amountCents ?? 0,
          date,
          account_id: Number(accountId),
          category_id:
            type === 'transfer' || categoryId === 'none' ? null : Number(categoryId),
          transfer_account_id: type === 'transfer' ? Number(transferAccountId) : null,
        })
      }}
    >
      <Tabs
        value={type}
        onValueChange={(value) => {
          setType(value as TransactionType)
          setCategoryId('none')
        }}
      >
        <TabsList className="w-full">
          <TabsTrigger value="expense" className="flex-1">
            {t('transactions.expense')}
          </TabsTrigger>
          <TabsTrigger value="income" className="flex-1">
            {t('transactions.income')}
          </TabsTrigger>
          <TabsTrigger value="transfer" className="flex-1">
            {t('transactions.transfer')}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="space-y-1.5">
        <Label htmlFor="tx-description">{t('transactions.description')}</Label>
        <Input
          id="tx-description"
          value={description}
          autoFocus
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="tx-amount">{t('transactions.amount')}</Label>
          <MoneyInput
            id="tx-amount"
            valueCents={amountCents}
            onChangeCents={setAmountCents}
            currency={currency}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tx-date">{t('transactions.date')}</Label>
          <Input
            id="tx-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>
          {type === 'transfer' ? t('transactions.fromAccount') : t('transactions.account')}
        </Label>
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

      {type === 'transfer' ? (
        <div className="space-y-1.5">
          <Label>{t('transactions.toAccount')}</Label>
          <Select value={transferAccountId} onValueChange={setTransferAccountId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t('transactions.selectAccount')} />
            </SelectTrigger>
            <SelectContent>
              {accounts
                .filter((account) => String(account.id) !== accountId)
                .map((account) => (
                  <SelectItem key={account.id} value={String(account.id)}>
                    {account.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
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
      )}

      <Button type="submit" className="w-full" disabled={pending || !valid}>
        {t('common.save')}
      </Button>
    </form>
  )
}

export function TransactionsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'BRL'
  const dateLocale = i18n.language.startsWith('pt') ? ptBR : enUS

  const [month, setMonth] = useState(currentMonth)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [accountFilter, setAccountFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  const [formState, setFormState] = useState<FormState | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)

  const filters = useMemo(
    () => ({
      month,
      page,
      page_size: PAGE_SIZE,
      q: search || undefined,
      account_id: accountFilter === 'all' ? undefined : Number(accountFilter),
      category_id: categoryFilter === 'all' ? undefined : Number(categoryFilter),
      type: typeFilter === 'all' ? undefined : (typeFilter as TransactionType),
    }),
    [month, page, search, accountFilter, categoryFilter, typeFilter],
  )

  const transactionsQuery = useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => listTransactions(filters),
  })
  const accountsQuery = useQuery({ queryKey: ['accounts'], queryFn: listAccounts })
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: listCategories })

  const accountName = (id: number | null) =>
    accountsQuery.data?.find((account) => account.id === id)?.name ?? ''
  const categoryOf = (id: number | null) =>
    categoriesQuery.data?.find((category) => category.id === id)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['transactions'] })
    queryClient.invalidateQueries({ queryKey: ['accounts'] })
  }
  const notifyError = (error: unknown) =>
    toast.error(t([`errors.${errorCode(error)}`, 'errors.unknown_error']))

  const saveMutation = useMutation({
    mutationFn: (vars: { id?: number; payload: TransactionPayload }) =>
      vars.id ? updateTransaction(vars.id, vars.payload) : createTransaction(vars.payload),
    onSuccess: () => {
      invalidate()
      setFormState(null)
      toast.success(t('common.saved'))
    },
    onError: notifyError,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteTransaction(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  const data = transactionsQuery.data
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const monthLabel = format(new Date(`${month}-01T00:00:00`), 'MMMM yyyy', {
    locale: dateLocale,
  })

  const changeMonth = (delta: number) => {
    setMonth((value) => shiftMonth(value, delta))
    setPage(1)
  }

  const amountDisplay = (tx: Transaction) => {
    if (tx.type === 'income')
      return <span className="amount text-income">+{formatCents(tx.amount_cents, currency, i18n.language)}</span>
    if (tx.type === 'expense')
      return <span className="amount text-expense">−{formatCents(tx.amount_cents, currency, i18n.language)}</span>
    return <span className="amount text-muted-foreground">{formatCents(tx.amount_cents, currency, i18n.language)}</span>
  }

  return (
    <div>
      <PageHeader
        title={t('nav.transactions')}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                downloadTransactionsCsv({ ...filters, page: undefined }).catch(notifyError)
              }
            >
              <Download className="size-4" /> {t('transactions.export')}
            </Button>
            <Button onClick={() => setFormState({ type: 'expense', transaction: null })}>
              <Plus className="size-4" /> {t('transactions.new')}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-md border bg-card">
          <Button variant="ghost" size="icon" className="size-9" onClick={() => changeMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="font-display min-w-36 px-1 text-center text-sm font-semibold capitalize">
            {monthLabel}
          </span>
          <Button variant="ghost" size="icon" className="size-9" onClick={() => changeMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div className="relative min-w-44 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            placeholder={t('transactions.search')}
            className="pl-9"
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </div>

        <Select
          value={accountFilter}
          onValueChange={(value) => {
            setAccountFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('transactions.allAccounts')}</SelectItem>
            {(accountsQuery.data ?? []).map((account) => (
              <SelectItem key={account.id} value={String(account.id)}>
                {account.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={categoryFilter}
          onValueChange={(value) => {
            setCategoryFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('transactions.allCategories')}</SelectItem>
            {(categoriesQuery.data ?? []).map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={typeFilter}
          onValueChange={(value) => {
            setTypeFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('transactions.allTypes')}</SelectItem>
            <SelectItem value="expense">{t('transactions.expense')}</SelectItem>
            <SelectItem value="income">{t('transactions.income')}</SelectItem>
            <SelectItem value="transfer">{t('transactions.transfer')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {transactionsQuery.isLoading ? (
        <Skeleton className="h-72 rounded-lg" />
      ) : items.length === 0 ? (
        <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
          <NotebookPen className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
            {t('transactions.empty')}
          </p>
          <Button
            className="mt-5"
            onClick={() => setFormState({ type: 'expense', transaction: null })}
          >
            <Plus className="size-4" /> {t('transactions.new')}
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <ul>
            {items.map((tx) => {
              const category = categoryOf(tx.category_id)
              return (
                <li
                  key={tx.id}
                  className="group flex items-center gap-3 border-b border-paper-line px-4 py-2.5 last:border-0"
                >
                  <span className="amount w-9 shrink-0 text-center text-xs text-muted-foreground">
                    {format(new Date(`${tx.date}T00:00:00`), 'dd/MM')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{tx.description}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {tx.type === 'transfer' ? (
                        <span className="inline-flex items-center gap-1">
                          {accountName(tx.account_id)}
                          <ArrowLeftRight className="size-3" />
                          {accountName(tx.transfer_account_id)}
                        </span>
                      ) : (
                        <>
                          {accountName(tx.account_id)}
                          {category ? (
                            <>
                              {' · '}
                              <span
                                className="mr-1 inline-block size-2 rounded-full align-baseline"
                                style={{
                                  backgroundColor: category.color ?? 'var(--muted-foreground)',
                                }}
                              />
                              {category.name}
                            </>
                          ) : null}
                        </>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm">{amountDisplay(tx)}</span>
                  <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => setFormState({ type: tx.type, transaction: tx })}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive"
                      onClick={() => setDeleting(tx)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {total > PAGE_SIZE ? (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{t('transactions.pageInfo', { page, lastPage, total })}</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= lastPage}
              onClick={() => setPage((value) => value + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={formState !== null} onOpenChange={(open) => !open && setFormState(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {formState?.transaction ? t('transactions.edit') : t('transactions.new')}
            </DialogTitle>
          </DialogHeader>
          {formState ? (
            <TransactionForm
              key={formState.transaction?.id ?? 'new'}
              state={formState}
              currency={currency}
              pending={saveMutation.isPending}
              onSubmit={(payload) =>
                saveMutation.mutate({ id: formState.transaction?.id, payload })
              }
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('transactions.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('transactions.deleteDescription', { name: deleting?.description ?? '' })}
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
