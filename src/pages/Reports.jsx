import { useState } from 'react'
import Icon from '../components/Icon'
import { currentMonthKey, todayISO } from '../lib/format'

const YEAR = new Date().getFullYear()

const REPORTES = [
  {
    id: 'general',
    titulo: 'Reporte financiero general',
    desc: 'Ganancias, pérdidas, gráfico mensual, resultado por obra y gastos por categoría.',
    icon: 'chart',
  },
  {
    id: 'movimientos',
    titulo: 'Ganancias y pérdidas detallado',
    desc: 'Todos los ingresos y gastos del periodo con totales. Se puede filtrar por obra.',
    icon: 'cash',
    porObra: true,
  },
  {
    id: 'trabajadores',
    titulo: 'Trabajadores y nómina',
    desc: 'Listado del personal, pago mensual, costo por obra y pagos de nómina realizados.',
    icon: 'users',
  },
  {
    id: 'obras',
    titulo: 'Construcciones',
    desc: 'Total del dinero en obras, cobrado, gastado, por cobrar y el detalle de cada una.',
    icon: 'building',
  },
]

const TIPOS = [
  { id: 'mes', label: 'Mes' },
  { id: 'anio', label: 'Año' },
  { id: 'rango', label: 'Rango' },
  { id: 'todo', label: 'Todo' },
]

export default function Reports({ data, notify }) {
  const year = YEAR
  const [p, setP] = useState({
    tipo: 'mes',
    mes: currentMonthKey(),
    anio: String(year),
    desde: `${year}-01-01`,
    hasta: todayISO(),
  })
  const [obra, setObra] = useState('')
  const [detalle, setDetalle] = useState(true)
  const [busy, setBusy] = useState('')

  const years = new Set([String(year)])
  data.movements.forEach((m) => m.fecha && years.add(m.fecha.slice(0, 4)))
  const yearList = [...years].sort().reverse()

  async function generar(rep, modo) {
    if (p.tipo === 'rango' && (!p.desde || !p.hasta || p.desde > p.hasta))
      return notify('error', 'Revisa el rango de fechas.')
    setBusy(rep.id + modo)
    // Ventana abierta en el mismo clic para que el navegador no la bloquee
    const win = modo === 'ver' ? window.open('', '_blank') : null
    try {
      const { buildPeriod, BUILDERS } = await import('../lib/reports')
      const period = buildPeriod(p, data.movements)
      const { doc, filename } = BUILDERS[rep.id](data, period, { projectId: obra, detalle })
      if (modo === 'ver' && win) {
        win.location.href = doc.output('bloburl')
      } else {
        doc.save(filename)
      }
    } catch (e) {
      win?.close()
      console.error(e)
      notify('error', 'No se pudo generar el PDF.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Documentos</p>
          <h2>Reportes PDF</h2>
        </div>
      </header>

      <section className="card">
        <div className="card__head">
          <h3>Periodo del reporte</h3>
        </div>
        <div className="segmented segmented--4">
          {TIPOS.map((t) => (
            <button key={t.id} className={p.tipo === t.id ? 'is-active' : ''} onClick={() => setP({ ...p, tipo: t.id })}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="report-period">
          {p.tipo === 'mes' && (
            <label className="field">
              <span>Mes</span>
              <input type="month" value={p.mes} onChange={(e) => setP({ ...p, mes: e.target.value || currentMonthKey() })} />
            </label>
          )}
          {p.tipo === 'anio' && (
            <label className="field">
              <span>Año</span>
              <select value={p.anio} onChange={(e) => setP({ ...p, anio: e.target.value })}>
                {yearList.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
          )}
          {p.tipo === 'rango' && (
            <>
              <label className="field">
                <span>Desde</span>
                <input type="date" value={p.desde} onChange={(e) => setP({ ...p, desde: e.target.value })} />
              </label>
              <label className="field">
                <span>Hasta</span>
                <input type="date" value={p.hasta} onChange={(e) => setP({ ...p, hasta: e.target.value })} />
              </label>
            </>
          )}
          {p.tipo === 'todo' && <p className="muted small">Incluye todos los movimientos registrados.</p>}
        </div>
      </section>

      <div className="report-grid">
        {REPORTES.map((rep) => (
          <article key={rep.id} className={`report report--${rep.id}`}>
            <div className="report__icon">
              <Icon name={rep.icon} size={24} />
            </div>
            <h4>{rep.titulo}</h4>
            <p className="muted small">{rep.desc}</p>

            {rep.porObra && (
              <label className="field">
                <span>Construcción</span>
                <select value={obra} onChange={(e) => setObra(e.target.value)}>
                  <option value="">Todas</option>
                  {data.projects.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {rep.id === 'obras' && (
              <label className="check">
                <input type="checkbox" checked={detalle} onChange={(e) => setDetalle(e.target.checked)} />
                <span>Incluir detalle de cada obra</span>
              </label>
            )}

            <div className="report__actions">
              <button className="btn btn--ghost" onClick={() => generar(rep, 'ver')} disabled={!!busy}>
                <Icon name="eye" size={18} /> Ver
              </button>
              <button className="btn btn--primary" onClick={() => generar(rep, 'descargar')} disabled={!!busy}>
                <Icon name="download" size={18} /> {busy === rep.id + 'descargar' ? 'Generando…' : 'Descargar PDF'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
