import {
  ArrowRightLeft,
  BookOpenText,
  Landmark,
  Menu,
  PiggyBank,
  ReceiptText,
  SlidersHorizontal,
  Tags,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router'

import { BrandMark } from '@/components/brand'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/', key: 'nav.dashboard', icon: BookOpenText, end: true },
  { to: '/transactions', key: 'nav.transactions', icon: ArrowRightLeft },
  { to: '/accounts', key: 'nav.accounts', icon: Landmark },
  { to: '/bills', key: 'nav.bills', icon: ReceiptText },
  { to: '/budgets', key: 'nav.budgets', icon: PiggyBank },
  { to: '/categories', key: 'nav.categories', icon: Tags },
  { to: '/settings', key: 'nav.settings', icon: SlidersHorizontal },
] as const

function Brand() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark className="size-8 shrink-0" />
      <div>
        <div className="font-display text-lg leading-none font-semibold">{t('app.name')}</div>
        <div className="mt-1 text-[11px] text-muted-foreground">{t('app.tagline')}</div>
      </div>
    </div>
  )
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  return (
    <nav className="flex flex-col gap-0.5" aria-label={t('app.name')}>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={'end' in item ? item.end : false}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
              isActive
                ? 'bg-sidebar-accent font-medium text-sidebar-foreground'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <item.icon className="size-4 shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
              <span>{t(item.key)}</span>
              {isActive ? (
                <span aria-hidden className="ml-auto size-1.5 rounded-full bg-expense/70" />
              ) : null}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-svh">
      {/* Sidebar desktop — a "margem" da caderneta */}
      <aside className="margin-rule sticky top-0 hidden h-svh w-60 shrink-0 flex-col bg-sidebar px-3 pt-5 pb-4 md:flex">
        <div className="px-3 pb-6">
          <Brand />
        </div>
        <NavItems />
        <div className="mt-auto border-t border-sidebar-border pt-3">
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar mobile */}
        <header className="sticky top-0 z-40 flex items-center gap-2 border-b bg-background px-3 py-2.5 md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={t('common.openMenu')}>
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="margin-rule w-64 bg-sidebar px-3 pt-5">
              <SheetTitle className="sr-only">{t('app.name')}</SheetTitle>
              <div className="px-3 pb-6">
                <Brand />
              </div>
              <NavItems onNavigate={() => setMobileOpen(false)} />
              <div className="mt-auto border-t border-sidebar-border pt-3 pb-4">
                <ThemeToggle />
              </div>
            </SheetContent>
          </Sheet>
          <BrandMark className="size-6" />
          <span className="font-display text-base font-semibold">{t('app.name')}</span>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
