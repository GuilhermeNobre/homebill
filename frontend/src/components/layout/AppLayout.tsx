import {
  ArrowRightLeft,
  BookOpenText,
  Landmark,
  LogOut,
  Menu,
  PiggyBank,
  ReceiptText,
  SlidersHorizontal,
  Tags,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useNavigate } from 'react-router'

import { BrandMark } from '@/components/brand'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/lib/auth'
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

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function UserMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-auto w-full justify-start gap-2.5 px-3 py-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 font-display text-[13px] font-semibold text-primary">
            {initialsOf(user.name)}
          </span>
          <span className="min-w-0 flex-1 truncate text-left text-sm">{user.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
          {user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate('/settings')}>
          <SlidersHorizontal className="size-4" /> {t('nav.settings')}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={logout}>
          <LogOut className="size-4" /> {t('nav.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SidebarFooter() {
  return (
    <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-border pt-3">
      <UserMenu />
      <ThemeToggle />
    </div>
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
        <SidebarFooter />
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
            <SheetContent side="left" className="margin-rule flex w-64 flex-col bg-sidebar px-3 pt-5 pb-4">
              <SheetTitle className="sr-only">{t('app.name')}</SheetTitle>
              <div className="px-3 pb-6">
                <Brand />
              </div>
              <NavItems onNavigate={() => setMobileOpen(false)} />
              <SidebarFooter />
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
