import { api } from '@/lib/api'

export interface Category {
  id: number
  name: string
  type: 'income' | 'expense'
  color: string | null
  archived: boolean
}

export interface CategoryPayload {
  name?: string
  type?: 'income' | 'expense'
  color?: string | null
  archived?: boolean
}

export function listCategories(): Promise<Category[]> {
  return api('/categories')
}

export function createCategory(payload: CategoryPayload): Promise<Category> {
  return api('/categories', { method: 'POST', body: payload })
}

export function updateCategory(id: number, payload: CategoryPayload): Promise<Category> {
  return api(`/categories/${id}`, { method: 'PATCH', body: payload })
}

export function deleteCategory(id: number): Promise<void> {
  return api(`/categories/${id}`, { method: 'DELETE' })
}
