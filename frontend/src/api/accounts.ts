import { api } from '@/lib/api'

export interface Account {
  id: number
  name: string
  type: string
  initial_balance_cents: number
  color: string | null
  archived: boolean
  balance_cents: number
}

export interface AccountPayload {
  name?: string
  type?: string
  initial_balance_cents?: number
  color?: string | null
  archived?: boolean
}

export function listAccounts(): Promise<Account[]> {
  return api('/accounts?include_archived=true')
}

export function createAccount(payload: AccountPayload): Promise<Account> {
  return api('/accounts', { method: 'POST', body: payload })
}

export function updateAccount(id: number, payload: AccountPayload): Promise<Account> {
  return api(`/accounts/${id}`, { method: 'PATCH', body: payload })
}

export function deleteAccount(id: number): Promise<void> {
  return api(`/accounts/${id}`, { method: 'DELETE' })
}
