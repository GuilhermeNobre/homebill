import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'

import { AppLayout } from '@/components/layout/AppLayout'
import { SplashScreen } from '@/components/SplashScreen'
import { useAuth } from '@/lib/auth'
import { AccountsPage } from '@/pages/AccountsPage'
import { BillsPage } from '@/pages/BillsPage'
import { BudgetsPage } from '@/pages/BudgetsPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { CategoriesPage } from '@/pages/CategoriesPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { TransactionsPage } from '@/pages/TransactionsPage'
import { UnderConstruction } from '@/pages/UnderConstruction'

function Protected() {
  const { user } = useAuth()
  const location = useLocation()
  if (user === undefined) return <SplashScreen />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

function AnonymousOnly() {
  const { user } = useAuth()
  if (user === undefined) return <SplashScreen />
  if (user) return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route element={<AnonymousOnly />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
      </Route>

      <Route element={<Protected />}>
        <Route element={<AppLayout />}>
          <Route index element={<UnderConstruction titleKey="nav.dashboard" />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="bills" element={<BillsPage />} />
          <Route path="budgets" element={<BudgetsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
