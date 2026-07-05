interface BrandMarkProps {
  className?: string
  /** Versão para fundos escuros (capa da caderneta) */
  inverted?: boolean
}

export function BrandMark({ className, inverted = false }: BrandMarkProps) {
  const cover = inverted ? 'var(--notebook-foreground)' : 'var(--primary)'
  const spine = inverted
    ? 'color-mix(in oklab, var(--notebook-foreground) 82%, var(--notebook))'
    : 'color-mix(in oklab, var(--primary) 78%, black)'
  const lines = inverted ? 'var(--notebook)' : 'var(--primary-foreground)'
  const coinRim = inverted ? 'var(--notebook)' : 'var(--background)'

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="4" y="3" width="24" height="26" rx="3.5" fill={cover} />
      <rect x="4" y="3" width="6" height="26" rx="3" fill={spine} />
      <rect x="7" y="3" width="3" height="26" fill={spine} />
      <path
        d="M14 10h10M14 15.5h10M14 21h6"
        stroke={lines}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="24" r="6.2" fill="#dfaf3c" stroke={coinRim} strokeWidth="1.4" />
      <circle cx="24.5" cy="24" r="3.7" fill="none" stroke="#8a6a1c" strokeWidth="1.2" />
    </svg>
  )
}
