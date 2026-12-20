import { currentMonthKey, monthKey } from './format'

export const payroll = (workers) =>
  workers.filter((w) => w.activo !== false).reduce((s, w) => s + (Number(w.salario) || 0), 0)

export function totals(movements) {
  let ingresos = 0
  let gastos = 0
  for (const m of movements) {
    if (m.tipo === 'ingreso') ingresos += Number(m.monto) || 0
    else gastos += Number(m.monto) || 0
  }
  return { ingresos, gastos, balance: ingresos - gastos }
}

export function filterByPeriod(movements, period) {
  const now = currentMonthKey()
  if (period === 'mes') return movements.filter((m) => monthKey(m.fecha) === now)
  if (period === 'anio') return movements.filter((m) => (m.fecha || '').slice(0, 4) === now.slice(0, 4))
  return movements
}

export function projectStats(project, movements) {
  const own = movements.filter((m) => m.projectId === project.id)
  const t = totals(own)
  const valor = Number(project.valor) || 0
  return { ...t, valor, avance: valor > 0 ? Math.min(100, (t.ingresos / valor) * 100) : 0 }
}

export const sortByDateDesc = (a, b) =>
  (b.fecha || '').localeCompare(a.fecha || '') || (b.creado || 0) - (a.creado || 0)

export const CATEGORIAS = {
  ingreso: ['Pago de cliente', 'Anticipo', 'Venta', 'Otro ingreso'],
  gasto: ['Nómina', 'Materiales', 'Maquinaria', 'Transporte', 'Permisos', 'Servicios', 'Otro gasto'],
}

export const ESTADOS = ['En curso', 'Pausada', 'Terminada']
