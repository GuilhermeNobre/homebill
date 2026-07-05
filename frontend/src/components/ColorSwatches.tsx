import { cn } from '@/lib/utils'

export const PALETTE = [
  '#47705b',
  '#b25f43',
  '#c99a3c',
  '#4e7d8c',
  '#7d5f78',
  '#8a6d4f',
  '#6f9a7d',
  '#c07a56',
  '#7d7f4e',
  '#857f72',
]

interface ColorSwatchesProps {
  value: string | null
  onChange: (color: string) => void
}

export function ColorSwatches({ value, onChange }: ColorSwatchesProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          className={cn(
            'size-7 rounded-full border border-black/10 transition-transform hover:scale-110',
            value === color && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
          )}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  )
}
