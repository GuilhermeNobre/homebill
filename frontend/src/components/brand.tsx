export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="4" y="3" width="24" height="26" rx="3.5" className="fill-primary" />
      <rect
        x="4"
        y="3"
        width="6"
        height="26"
        rx="3"
        fill="color-mix(in oklab, var(--primary) 78%, black)"
      />
      <rect
        x="7"
        y="3"
        width="3"
        height="26"
        fill="color-mix(in oklab, var(--primary) 78%, black)"
      />
      <path
        d="M14 10h10M14 15.5h10M14 21h6"
        className="stroke-primary-foreground"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="24" r="6.2" fill="#dfaf3c" stroke="var(--background)" strokeWidth="1.4" />
      <circle cx="24.5" cy="24" r="3.7" fill="none" stroke="#8a6a1c" strokeWidth="1.2" />
    </svg>
  )
}
