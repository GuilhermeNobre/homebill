import { api, getToken } from '@/lib/api'

export type TransactionType = 'income' | 'expense' | 'transfer'

export interface Transaction {
  id: number
  account_id: number
  category_id: number | null
  type: TransactionType
  amount_cents: number
  date: string
  description: string
  notes: string | null
  transfer_account_id: number | null
}

export interface TransactionPage {
  items: Transaction[]
  total: number
  page: number
  page_size: number
}

export interface TransactionFilters {
  month?: string
  account_id?: number
  category_id?: number
  type?: TransactionType
  q?: string
  page?: number
  page_size?: number
}

export interface TransactionPayload {
  account_id?: number
  category_id?: number | null
  type?: TransactionType
  amount_cents?: number
  date?: string
  description?: string
  transfer_account_id?: number | null
}

function toQuery(filters: TransactionFilters): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function listTransactions(filters: TransactionFilters): Promise<TransactionPage> {
  return api(`/transactions${toQuery(filters)}`)
}

export function createTransaction(payload: TransactionPayload): Promise<Transaction> {
  return api('/transactions', { method: 'POST', body: payload })
}

export function updateTransaction(
  id: number,
  payload: TransactionPayload,
): Promise<Transaction> {
  return api(`/transactions/${id}`, { method: 'PATCH', body: payload })
}

export function deleteTransaction(id: number): Promise<void> {
  return api(`/transactions/${id}`, { method: 'DELETE' })
}

export async function downloadTransactionsCsv(filters: TransactionFilters): Promise<void> {
  const token = getToken()
  const response = await fetch(`/api/v1/transactions/export${toQuery(filters)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) throw new Error('export_failed')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filters.month ? `homebill-${filters.month}.csv` : 'homebill-transactions.csv'
  link.click()
  URL.revokeObjectURL(url)
}
