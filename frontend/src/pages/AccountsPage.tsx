import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArchiveRestore, Landmark, MoreVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  createAccount,
  deleteAccount,
  listAccounts,
  updateAccount,
} from '@/api/accounts'
import type { Account, AccountPayload } from '@/api/accounts'
import { ColorSwatches } from '@/components/ColorSwatches'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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

const ACCOUNT_TYPES = ['checking', 'savings', 'cash', 'investment', 'other'] as const

interface AccountFormProps {
  account: Account | null
  currency: string
  pending: boolean
  onSubmit: (payload: AccountPayload) => void
}

function AccountForm({ account, currency, pending, onSubmit }: AccountFormProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState(account?.type ?? 'checking')
  const [initialCents, setInitialCents] = useState<number | null>(
    account?.initial_balance_cents ?? 0,
  )
  const [color, setColor] = useState<string | null>(account?.color ?? null)

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        onSubmit({
          name: name.trim(),
          type,
          initial_balance_cents: initialCents ?? 0,
          color,
        })
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="account-name">{t('accounts.name')}</Label>
        <Input
          id="account-name"
          value={name}
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>{t('accounts.type')}</Label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACCOUNT_TYPES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`accountType.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="account-balance">{t('accounts.initialBalance')}</Label>
          <MoneyInput
            id="account-balance"
            valueCents={initialCents}
            onChangeCents={setInitialCents}
            currency={currency}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t('accounts.color')}</Label>
        <ColorSwatches value={color} onChange={setColor} />
      </div>

      <Button type="submit" className="w-full" disabled={pending || !name.trim()}>
        {t('common.save')}
      </Button>
    </form>
  )
}

function AccountCard({
  account,
  format,
  onEdit,
  onToggleArchive,
  onDelete,
}: {
  account: Account
  format: (cents: number) => string
  onEdit: () => void
  onToggleArchive: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation()
  return (
    <div
      className={cn(
        'rounded-lg border border-l-4 bg-card shadow-xs transition-opacity',
        account.archived && 'opacity-55',
      )}
      style={{ borderLeftColor: account.color ?? 'var(--border)' }}
    >
      <div className="flex items-start justify-between px-4 pt-3.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{account.name}</div>
          <div className="text-xs text-muted-foreground">{t(`accountType.${account.type}`)}</div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-2 size-8">
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="size-4" /> {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onToggleArchive}>
              {account.archived ? (
                <>
                  <ArchiveRestore className="size-4" /> {t('accounts.unarchive')}
                </>
              ) : (
                <>
                  <Archive className="size-4" /> {t('accounts.archive')}
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2 className="size-4" /> {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="px-4 pt-2 pb-4">
        <span
          className={cn(
            'amount text-xl font-medium',
            account.balance_cents < 0 && 'text-expense',
          )}
        >
          {format(account.balance_cents)}
        </span>
      </div>
    </div>
  )
}

export function AccountsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const currency = user?.currency ?? 'BRL'
  const format = (cents: number) => formatCents(cents, currency, i18n.language)

  const accountsQuery = useQuery({ queryKey: ['accounts'], queryFn: listAccounts })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['accounts'] })
  const notifyError = (error: unknown) =>
    toast.error(t([`errors.${errorCode(error)}`, 'errors.unknown_error']))

  const saveMutation = useMutation({
    mutationFn: (vars: { id?: number; payload: AccountPayload }) =>
      vars.id ? updateAccount(vars.id, vars.payload) : createAccount(vars.payload),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
      toast.success(t('common.saved'))
    },
    onError: notifyError,
  })

  const archiveMutation = useMutation({
    mutationFn: (account: Account) => updateAccount(account.id, { archived: !account.archived }),
    onSuccess: invalidate,
    onError: notifyError,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAccount(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
    onError: (error) => {
      notifyError(error)
      setDeleting(null)
    },
  })

  const accounts = accountsQuery.data ?? []
  const active = accounts.filter((account) => !account.archived)
  const archived = accounts.filter((account) => account.archived)
  const total = active.reduce((sum, account) => sum + account.balance_cents, 0)

  const openNew = () => {
    setEditing(null)
    setDialogOpen(true)
  }
  const openEdit = (account: Account) => {
    setEditing(account)
    setDialogOpen(true)
  }

  return (
    <div>
      <PageHeader
        title={t('nav.accounts')}
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> {t('accounts.new')}
          </Button>
        }
      />

      {accountsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="ruled rounded-lg border border-dashed bg-card/60 p-10 text-center">
          <Landmark className="mx-auto size-8 text-muted-foreground/70" strokeWidth={1.5} />
          <p className="mx-auto mt-4 max-w-sm text-sm text-muted-foreground">
            {t('accounts.empty')}
          </p>
          <Button className="mt-5" onClick={openNew}>
            <Plus className="size-4" /> {t('accounts.new')}
          </Button>
        </div>
      ) : (
        <>
          <div className="ruled mb-6 rounded-lg border bg-card px-5 py-4">
            <div className="text-[11px] tracking-[0.15em] text-muted-foreground uppercase">
              {t('accounts.totalBalance')}
            </div>
            <div className={cn('amount mt-1 text-3xl font-semibold', total < 0 && 'text-expense')}>
              {format(total)}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {t('accounts.totalHint', { count: active.length })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {active.map((account) => (
              <AccountCard
                key={account.id}
                account={account}
                format={format}
                onEdit={() => openEdit(account)}
                onToggleArchive={() => archiveMutation.mutate(account)}
                onDelete={() => setDeleting(account)}
              />
            ))}
          </div>

          {archived.length > 0 ? (
            <div className="mt-8">
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
                onClick={() => setShowArchived((value) => !value)}
              >
                {t('accounts.archived')} ({archived.length})
              </button>
              {showArchived ? (
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {archived.map((account) => (
                    <AccountCard
                      key={account.id}
                      account={account}
                      format={format}
                      onEdit={() => openEdit(account)}
                      onToggleArchive={() => archiveMutation.mutate(account)}
                      onDelete={() => setDeleting(account)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? t('accounts.edit') : t('accounts.new')}</DialogTitle>
          </DialogHeader>
          <AccountForm
            key={editing?.id ?? 'new'}
            account={editing}
            currency={currency}
            pending={saveMutation.isPending}
            onSubmit={(payload) => saveMutation.mutate({ id: editing?.id, payload })}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('accounts.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('accounts.deleteDescription', { name: deleting?.name ?? '' })}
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
