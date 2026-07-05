/**
 * Dinheiro no Homebill é sempre um inteiro em centavos (igual ao backend).
 * A formatação acontece apenas na borda da UI, via Intl.
 */

export function formatCents(cents: number, currency = 'BRL', locale = 'pt-BR'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100)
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
