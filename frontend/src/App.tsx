import { Navigate, Route, Routes } from 'react-router'

import { AppLayout } from '@/components/layout/AppLayout'
import { UnderConstruction } from '@/pages/UnderConstruction'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<UnderConstruction titleKey="nav.dashboard" />} />
        <Route path="transactions" element={<UnderConstruction titleKey="nav.transactions" />} />
        <Route path="accounts" element={<UnderConstruction titleKey="nav.accounts" />} />
        <Route path="bills" element={<UnderConstruction titleKey="nav.bills" />} />
        <Route path="budgets" element={<UnderConstruction titleKey="nav.budgets" />} />
        <Route path="categories" element={<UnderConstruction titleKey="nav.categories" />} />
        <Route path="settings" element={<UnderConstruction titleKey="nav.settings" />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
