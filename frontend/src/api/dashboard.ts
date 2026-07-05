import { api } from '@/lib/api'
import type { BillOccurrence } from '@/api/bills'
import type { Budget } from '@/api/budgets'
import type { Transaction } from '@/api/transactions'

export interface DashboardAccount {
  id: number
  name: string
  color: string | null
  balance_cents: number
}

export interface CategorySpend {
  category_id: number | null
  name: string | null
  color: string | null
  amount_cents: number
}

export interface MonthFlow {
  month: string
  income_cents: number
  expense_cents: number
}

export interface Dashboard {
  total_balance_cents: number
  accounts: DashboardAccount[]
  month_income_cents: number
  month_expense_cents: number
  by_category: CategorySpend[]
  history: MonthFlow[]
  upcoming_bills: BillOccurrence[]
  budgets: Budget[]
  recent_transactions: Transaction[]
}

export function getDashboard(month: string): Promise<Dashboard> {
  return api(`/dashboard?month=${month}`)
}
