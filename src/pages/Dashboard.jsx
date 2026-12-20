import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import BarChart from '../components/BarChart'
import { filterByPeriod, payroll, projectStats, sortByDateDesc, totals } from '../lib/calc'
import { dateLabel, lastMonths, money, monthKey } from '../lib/format'

const PERIODOS = [
  { id: 'mes', label: 'Este mes' },
  { id: 'anio', label: 'Este año' },
  { id: 'todo', label: 'Todo' },
]

export default function Dashboard({ data, go }) {
  const { workers, projects, movements, settings } = data
  const cur = settings.moneda
  const [period, setPeriod] = useState('mes')

  const t = useMemo(() => totals(filterByPeriod(movements, period)), [movements, period])
  const nomina = payroll(workers)
  const activos = workers.filter((w) => w.activo !== false).length
  const valorObras = projects.reduce((s, p) => s + (Number(p.valor) || 0), 0)
  const obrasActivas = projects.filter((p) => p.estado === 'En curso').length

  const series = useMemo(
    () =>
      lastMonths(6).map((key) => {
        const r = totals(movements.filter((m) => monthKey(m.fecha) === key))
        return { key, ...r }
      }),
    [movements],
  )

  const recientes = [...movements].sort(sortByDateDesc).slice(0, 6)
  const topObras = projects
    .map((p) => ({ p, s: projectStats(p, movements) }))
    .sort((a, b) => b.s.valor - a.s.valor)
    .slice(0, 5)

  const positivo = t.balance >= 0

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Resumen general</p>
          <h2>Buen día, Danilo</h2>
        </div>
        <div className="segmented" role="tablist">
          {PERIODOS.map((p) => (
            <button key={p.id} className={period === p.id ? 'is-active' : ''} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <section className={`hero-card ${positivo ? 'is-up' : 'is-down'}`}>
        <div>
          <p className="hero-card__label">{positivo ? 'Ganancia neta' : 'Pérdida neta'} · {PERIODOS.find((p) => p.id === period).label.toLowerCase()}</p>
          <p className="hero-card__value">{money(t.balance, cur)}</p>
          <p className="hero-card__hint">
            Ingresos {money(t.ingresos, cur)} − Gastos {money(t.gastos, cur)}
          </p>
        </div>
        <div className="hero-card__badge">
          <Icon name={positivo ? 'up' : 'down'} size={28} stroke={2.2} />
        </div>
      </section>

      <section className="kpis">
        <Kpi icon="building" label="Total en construcciones" value={money(valorObras, cur)} hint={`${projects.length} obras · ${obrasActivas} en curso`} onClick={() => go('obras')} />
        <Kpi icon="users" label="Nómina mensual" value={money(nomina, cur)} hint={`${activos} trabajadores activos`} onClick={() => go('trabajadores')} />
        <Kpi icon="up" tone="up" label="Ingresos" value={money(t.ingresos, cur)} hint="Ganancias registradas" onClick={() => go('finanzas')} />
        <Kpi icon="down" tone="down" label="Gastos" value={money(t.gastos, cur)} hint="Pérdidas y costos" onClick={() => go('finanzas')} />
      </section>

      <div className="grid-2">
        <section className="card">
          <div className="card__head">
            <h3>Ingresos vs. gastos</h3>
            <span className="muted small">Últimos 6 meses</span>
          </div>
          <BarChart series={series} moneda={cur} />
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Movimientos recientes</h3>
            <button className="link" onClick={() => go('finanzas')}>
              Ver todos
            </button>
          </div>
          {recientes.length === 0 ? (
            <Empty text="Aún no hay movimientos. Registra tus ingresos y gastos en Finanzas." />
          ) : (
            <ul className="mov-list">
              {recientes.map((m) => (
                <li key={m.id} className="mov">
                  <span className={`mov__icon ${m.tipo === 'ingreso' ? 'is-up' : 'is-down'}`}>
                    <Icon name={m.tipo === 'ingreso' ? 'up' : 'down'} size={16} stroke={2.2} />
                  </span>
                  <div className="mov__main">
                    <strong>{m.concepto}</strong>
                    <span className="muted small">
                      {dateLabel(m.fecha)} · {m.categoria}
                    </span>
                  </div>
                  <span className={`mov__amount ${m.tipo === 'ingreso' ? 'up' : 'down'}`}>
                    {m.tipo === 'ingreso' ? '+' : '−'}
                    {money(m.monto, cur)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card__head">
          <h3>Construcciones principales</h3>
          <button className="link" onClick={() => go('obras')}>
            Ver todas
          </button>
        </div>
        {topObras.length === 0 ? (
          <Empty text="Todavía no registras construcciones." />
        ) : (
          <div className="obra-rows">
            {topObras.map(({ p, s }) => (
              <div key={p.id} className="obra-row">
                <div className="obra-row__name">
                  <strong>{p.nombre}</strong>
                  <span className="muted small">{p.estado}</span>
                </div>
                <div className="obra-row__num">
                  <span className="muted small">Valor</span>
                  <strong>{money(s.valor, cur)}</strong>
                </div>
                <div className="obra-row__num">
                  <span className="muted small">Resultado</span>
                  <strong className={s.balance >= 0 ? 'up' : 'down'}>{money(s.balance, cur)}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Kpi({ icon, label, value, hint, tone, onClick }) {
  return (
    <button className={`kpi ${tone ? `kpi--${tone}` : ''}`} onClick={onClick}>
      <span className="kpi__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="kpi__label">{label}</span>
      <span className="kpi__value">{value}</span>
      <span className="kpi__hint">{hint}</span>
    </button>
  )
}

export function Empty({ text }) {
  return <div className="empty">{text}</div>
}
