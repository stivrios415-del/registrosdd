export const MONEDAS = [
  { code: 'USD', label: 'Dólar estadounidense (USD)', locale: 'en-US' },
  { code: 'COP', label: 'Peso colombiano (COP)', locale: 'es-CO' },
  { code: 'MXN', label: 'Peso mexicano (MXN)', locale: 'es-MX' },
  { code: 'PEN', label: 'Sol peruano (PEN)', locale: 'es-PE' },
  { code: 'CLP', label: 'Peso chileno (CLP)', locale: 'es-CL' },
  { code: 'ARS', label: 'Peso argentino (ARS)', locale: 'es-AR' },
  { code: 'DOP', label: 'Peso dominicano (DOP)', locale: 'es-DO' },
  { code: 'GTQ', label: 'Quetzal (GTQ)', locale: 'es-GT' },
  { code: 'HNL', label: 'Lempira (HNL)', locale: 'es-HN' },
  { code: 'EUR', label: 'Euro (EUR)', locale: 'es-ES' },
]

export function money(value, code = 'USD', compact = false) {
  const m = MONEDAS.find((x) => x.code === code) || MONEDAS[0]
  const n = Number(value) || 0
  try {
    return new Intl.NumberFormat(m.locale, {
      style: 'currency',
      currency: m.code,
      maximumFractionDigits: compact ? 1 : n % 1 === 0 ? 0 : 2,
      notation: compact ? 'compact' : 'standard',
    }).format(n)
  } catch {
    return `${m.code} ${n.toFixed(2)}`
  }
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const MESES_C = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const monthKey = (iso) => (iso || '').slice(0, 7) // "2026-12"

export const currentMonthKey = () => monthKey(todayISO())

export function monthLabel(key, short = false) {
  const [y, m] = key.split('-').map(Number)
  return short ? `${MESES_C[m - 1]}` : `${MESES[m - 1]} ${y}`
}

export function lastMonths(n) {
  const out = []
  const d = new Date()
  d.setDate(1)
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export function dateLabel(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MESES_C[m - 1]} ${y}`
}

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
