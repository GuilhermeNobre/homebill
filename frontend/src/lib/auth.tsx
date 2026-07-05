import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import * as authApi from '@/api/auth'
import type { RegisterPayload, User } from '@/api/auth'
import { clearToken, getToken, setToken } from '@/lib/api'
import i18n from '@/lib/i18n'

interface AuthContextValue {
  /** undefined = ainda carregando a sessão; null = deslogado */
  user: User | null | undefined
  login: (email: string, password: string) => Promise<void>
  registerUser: (payload: Omit<RegisterPayload, 'locale'>) => Promise<void>
  logout: () => void
  setUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function applyUserLocale(user: User) {
  if (user.locale && user.locale !== i18n.language) {
    void i18n.changeLanguage(user.locale)
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null | undefined>(undefined)

  useEffect(() => {
    if (!getToken()) {
      setUserState(null)
      return
    }
    authApi
      .me()
      .then((loaded) => {
        setUserState(loaded)
        applyUserLocale(loaded)
      })
      .catch(() => {
        clearToken()
        setUserState(null)
      })
  }, [])

  useEffect(() => {
    const onUnauthorized = () => setUserState(null)
    window.addEventListener('homebill:unauthorized', onUnauthorized)
    return () => window.removeEventListener('homebill:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const response = await authApi.login(email, password)
    setToken(response.access_token)
    setUserState(response.user)
    applyUserLocale(response.user)
  }, [])

  const registerUser = useCallback(async (payload: Omit<RegisterPayload, 'locale'>) => {
    const locale = i18n.language.startsWith('en') ? 'en' : 'pt-BR'
    const response = await authApi.register({ ...payload, locale })
    setToken(response.access_token)
    setUserState(response.user)
  }, [])

  const logout = useCallback(() => {
    clearToken()
    setUserState(null)
  }, [])

  const setUser = useCallback((next: User) => {
    setUserState(next)
    applyUserLocale(next)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, registerUser, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return context
}
