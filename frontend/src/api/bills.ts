import { api } from '@/lib/api'

export type BillRecurrence = 'monthly' | 'yearly' | 'once'

export interface Bill {
  id: number
  name: string
  category_id: number | null
  expected_amount_cents: number
  due_day: number
  recurrence: BillRecurrence
  due_month: number | null
  start_month: string
  active: boolean
  notes: string | null
}

export interface BillPayload {
  name?: string
  category_id?: number | null
  expected_amount_cents?: number
  due_day?: number
  recurrence?: BillRecurrence
  due_month?: number | null
  start_month?: string
  active?: boolean
}

export interface BillOccurrence {
  id: number
  bill_id: number
  bill_name: string
  category_id: number | null
  reference_month: string
  due_date: string
  amount_cents: number
  status: 'pending' | 'paid'
  transaction_id: number | null
}

export function listBills(): Promise<Bill[]> {
  return api('/bills')
}

export function createBill(payload: BillPayload): Promise<Bill> {
  return api('/bills', { method: 'POST', body: payload })
}

export function updateBill(id: number, payload: BillPayload): Promise<Bill> {
  return api(`/bills/${id}`, { method: 'PATCH', body: payload })
}

export function deleteBill(id: number): Promise<void> {
  return api(`/bills/${id}`, { method: 'DELETE' })
}

export function listOccurrences(month: string): Promise<BillOccurrence[]> {
  return api(`/bills/occurrences?month=${month}`)
}

export function payOccurrence(
  id: number,
  payload: { account_id: number; amount_cents?: number; date?: string },
): Promise<BillOccurrence> {
  return api(`/bills/occurrences/${id}/pay`, { method: 'POST', body: payload })
}

export function unpayOccurrence(id: number): Promise<BillOccurrence> {
  return api(`/bills/occurrences/${id}/unpay`, { method: 'POST' })
}
