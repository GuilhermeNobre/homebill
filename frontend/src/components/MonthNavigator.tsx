import { format } from 'date-fns'
import { enUS, ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

export function currentMonth(): string {
  return format(new Date(), 'yyyy-MM')
}

export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number)
  return format(new Date(year, mon - 1 + delta, 1), 'yyyy-MM')
}

export function MonthNavigator({
  value,
  onChange,
}: {
  value: string
  onChange: (month: string) => void
}) {
  const { i18n } = useTranslation()
  const locale = i18n.language.startsWith('pt') ? ptBR : enUS
  const label = format(new Date(`${value}-01T00:00:00`), 'MMMM yyyy', { locale })

  return (
    <div className="flex items-center rounded-md border bg-card">
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        onClick={() => onChange(shiftMonth(value, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>
      <span className="font-display min-w-36 px-1 text-center text-sm font-semibold capitalize">
        {label}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        onClick={() => onChange(shiftMonth(value, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  )
}
