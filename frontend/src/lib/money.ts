/**
 * Dinheiro no Homebill é sempre um inteiro em centavos (igual ao backend).
 * A formatação acontece apenas na borda da UI, via Intl.
 */

export function formatCents(cents: number, currency = 'BRL', locale = 'pt-BR'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100)
}

export function currencySymbol(currency: string, locale = 'pt-BR'): string {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0)
  return parts.find((part) => part.type === 'currency')?.value ?? currency
}

/** Centavos -> texto editável ("1234,56" em pt, "1234.56" nos demais). */
export function centsToInput(cents: number, locale = 'pt-BR'): string {
  const text = (cents / 100).toFixed(2)
  return locale.startsWith('pt') ? text.replace('.', ',') : text
}

/** "1.234,56" -> 123456. Aceita entrada com vírgula ou ponto decimal. */
export function parseToCents(raw: string): number | null {
  const cleaned = raw.replace(/[^\d,.-]/g, '')
  if (!cleaned) return null
  // Último separador (vírgula ou ponto) é tratado como decimal.
  const normalized = cleaned.replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.')
  const value = Number(normalized)
  if (Number.isNaN(value)) return null
  return Math.round(value * 100)
}
