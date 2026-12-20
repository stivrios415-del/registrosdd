import { money, monthLabel } from '../lib/format'

/** Gráfico de barras: ingresos vs gastos por mes (SVG, sin librerías). */
export default function BarChart({ series, moneda }) {
  const W = 640
  const H = 240
  const pad = { t: 16, r: 8, b: 30, l: 8 }
  const max = Math.max(1, ...series.flatMap((s) => [s.ingresos, s.gastos]))
  const innerW = W - pad.l - pad.r
  const innerH = H - pad.t - pad.b
  const group = innerW / series.length
  const bw = Math.min(26, group / 3.2)

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ingresos y gastos por mes">
        {[0.25, 0.5, 0.75, 1].map((p) => (
          <line
            key={p}
            x1={pad.l}
            x2={W - pad.r}
            y1={pad.t + innerH * (1 - p)}
            y2={pad.t + innerH * (1 - p)}
            className="chart__grid"
          />
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + innerH} y2={pad.t + innerH} className="chart__axis" />
        {series.map((s, i) => {
          const cx = pad.l + group * i + group / 2
          const hi = (s.ingresos / max) * innerH
          const hg = (s.gastos / max) * innerH
          return (
            <g key={s.key}>
              <rect x={cx - bw - 2} y={pad.t + innerH - hi} width={bw} height={hi} rx="4" className="chart__in">
                <title>{`${monthLabel(s.key)} · Ingresos ${money(s.ingresos, moneda)}`}</title>
              </rect>
              <rect x={cx + 2} y={pad.t + innerH - hg} width={bw} height={hg} rx="4" className="chart__out">
                <title>{`${monthLabel(s.key)} · Gastos ${money(s.gastos, moneda)}`}</title>
              </rect>
              <text x={cx} y={H - 8} textAnchor="middle" className="chart__label">
                {monthLabel(s.key, true)}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="chart__legend">
        <span>
          <i className="dot dot--in" /> Ingresos
        </span>
        <span>
          <i className="dot dot--out" /> Gastos
        </span>
      </div>
    </div>
  )
}
