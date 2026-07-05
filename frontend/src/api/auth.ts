import { api } from '@/lib/api'

export interface User {
  id: number
  email: string
  name: string
  locale: string
  currency: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface RegisterPayload {
  email: string
  name: string
  password: string
  locale: string
  currency?: string
}

export interface UpdateMePayload {
  name?: string
  locale?: string
  currency?: string
  current_password?: string
  new_password?: string
}

export function login(email: string, password: string): Promise<TokenResponse> {
  return api('/auth/login', { method: 'POST', body: { email, password } })
}

export function register(payload: RegisterPayload): Promise<TokenResponse> {
  return api('/auth/register', { method: 'POST', body: payload })
}

export function me(): Promise<User> {
  return api('/auth/me')
}

export function updateMe(payload: UpdateMePayload): Promise<User> {
  return api('/auth/me', { method: 'PATCH', body: payload })
}

export function authConfig(): Promise<{ allow_registration: boolean }> {
  return api('/auth/config')
}
