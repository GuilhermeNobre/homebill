import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Input } from '@/components/ui/input'
import { centsToInput, currencySymbol, parseToCents } from '@/lib/money'
import { cn } from '@/lib/utils'

interface MoneyInputProps {
  id?: string
  valueCents: number | null
  onChangeCents: (cents: number | null) => void
  currency: string
  autoFocus?: boolean
  className?: string
}

export function MoneyInput({
  id,
  valueCents,
  onChangeCents,
  currency,
  autoFocus,
  className,
}: MoneyInputProps) {
  const { i18n } = useTranslation()
  const [raw, setRaw] = useState(() =>
    valueCents !== null && valueCents !== 0 ? centsToInput(valueCents, i18n.language) : '',
  )

  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
        {currencySymbol(currency, i18n.language)}
      </span>
      <Input
        id={id}
        inputMode="decimal"
        autoFocus={autoFocus}
        placeholder={i18n.language.startsWith('pt') ? '0,00' : '0.00'}
        value={raw}
        onChange={(event) => {
          setRaw(event.target.value)
          onChangeCents(parseToCents(event.target.value))
        }}
        className="amount pl-10 text-right"
      />
    </div>
  )
}
