import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import { BrandMark } from '@/components/brand'

const coverStyle = {
  '--ruled-gap': '2.75rem',
  '--paper-line': 'oklch(0.955 0.011 92 / 9%)',
} as CSSProperties

export function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-svh bg-background">
      {/* Capa da caderneta */}
      <aside
        className="margin-rule ruled hidden w-[42%] max-w-xl flex-col justify-between bg-notebook text-notebook-foreground lg:flex"
        style={coverStyle}
      >
        <div className="p-10">
          <div className="flex items-center gap-3">
            <BrandMark inverted className="size-10" />
            <span className="font-display text-2xl font-semibold">{t('app.name')}</span>
          </div>
          <p className="mt-3 max-w-xs text-sm opacity-75">{t('app.tagline')}</p>
        </div>
        <div className="p-10">
          <p className="max-w-md font-display text-3xl leading-snug opacity-90">
            {t('auth.coverQuote')}
          </p>
          <div className="mt-8 flex items-center gap-3 text-[11px] tracking-[0.2em] uppercase opacity-55">
            <span aria-hidden className="inline-block h-px w-8 bg-current" />
            <span>{t('app.name')} · open source</span>
          </div>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-2.5 lg:hidden">
            <BrandMark className="size-8" />
            <span className="font-display text-xl font-semibold">{t('app.name')}</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
