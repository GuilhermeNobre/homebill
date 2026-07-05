import { api } from '@/lib/api'

export interface Budget {
  id: number
  category_id: number
  monthly_limit_cents: number
  spent_cents: number
}

export function listBudgets(month: string): Promise<Budget[]> {
  return api(`/budgets?month=${month}`)
}

export function upsertBudget(payload: {
  category_id: number
  monthly_limit_cents: number
}): Promise<Budget> {
  return api('/budgets', { method: 'PUT', body: payload })
}

export function deleteBudget(id: number): Promise<void> {
  return api(`/budgets/${id}`, { method: 'DELETE' })
}
