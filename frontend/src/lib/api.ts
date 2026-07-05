const TOKEN_KEY = 'homebill.token'

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function errorCode(error: unknown): string {
  return error instanceof ApiError ? error.code : 'unknown_error'
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })

  if (!response.ok) {
    let code = 'unknown_error'
    try {
      const data = await response.json()
      if (typeof data.detail === 'string') code = data.detail
    } catch {
      // corpo não-JSON: mantém unknown_error
    }
    if (response.status === 401 && code !== 'invalid_credentials') {
      clearToken()
      window.dispatchEvent(new Event('homebill:unauthorized'))
    }
    throw new ApiError(response.status, code)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
