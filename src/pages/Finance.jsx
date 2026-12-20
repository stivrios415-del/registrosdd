import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import Modal, { Confirm } from '../components/Modal'
import { Empty } from './Dashboard'
import { CATEGORIAS, sortByDateDesc, totals } from '../lib/calc'
import { currentMonthKey, dateLabel, money, monthKey, monthLabel, todayISO } from '../lib/format'

const blank = (tipo, projectId = '') => ({
  tipo,
  monto: '',
  concepto: '',
  categoria: CATEGORIAS[tipo][0],
  projectId,
  fecha: todayISO(),
  notas: '',
})

export default function Finance({ data, api, params }) {
  const { movements, projects, settings } = data
  const cur = settings.moneda
  const [mes, setMes] = useState(params?.projectId ? '' : currentMonthKey())
  const [tipo, setTipo] = useState('todos')
  const [obra, setObra] = useState(params?.projectId || '')
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)

  const filtered = useMemo(
    () =>
      movements
        .filter((m) => !mes || monthKey(m.fecha) === mes)
        .filter((m) => !obra || m.projectId === obra)
        .sort(sortByDateDesc),
    [movements, mes, obra],
  )
  const t = totals(filtered)
  const shown = filtered.filter((m) => tipo === 'todos' || m.tipo === tipo)

  // Gastos por categoría (para el desglose)
  const porCategoria = useMemo(() => {
    const map = {}
    filtered.filter((m) => m.tipo === 'gasto').forEach((m) => (map[m.categoria] = (map[m.categoria] || 0) + Number(m.monto)))
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [filtered])

  async function save(form) {
    const ok = await api.saveMovement({ ...form, concepto: form.concepto.trim(), monto: Number(form.monto) || 0 })
    if (ok) setEditing(null)
  }

  const projectName = (id) => projects.find((p) => p.id === id)?.nombre
  const positivo = t.balance >= 0

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Ganancias y pérdidas</p>
          <h2>Finanzas</h2>
        </div>
        <div className="head-actions">
          <button className="btn btn--down" onClick={() => setEditing(blank('gasto', obra))}>
            <Icon name="down" size={18} /> Gasto
          </button>
          <button className="btn btn--up" onClick={() => setEditing(blank('ingreso', obra))}>
            <Icon name="up" size={18} /> Ingreso
          </button>
        </div>
      </header>

      <div className="filters">
        <label className="field field--inline">
          <span>Mes</span>
          <div className="row-gap">
            <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
            {mes && (
              <button className="btn btn--ghost btn--sm" onClick={() => setMes('')}>
                Todo
              </button>
            )}
          </div>
        </label>
        <label className="field field--inline">
          <span>Construcción</span>
          <select value={obra} onChange={(e) => setObra(e.target.value)}>
            <option value="">Todas</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="pl">
        <div className="pl__item pl__item--up">
          <span>Ganancias (ingresos)</span>
          <strong>{money(t.ingresos, cur)}</strong>
        </div>
        <div className="pl__item pl__item--down">
          <span>Pérdidas (gastos)</span>
          <strong>{money(t.gastos, cur)}</strong>
        </div>
        <div className={`pl__item pl__item--total ${positivo ? 'is-up' : 'is-down'}`}>
          <span>{positivo ? 'Resultado: ganancia' : 'Resultado: pérdida'}</span>
          <strong>{money(t.balance, cur)}</strong>
          <small>{mes ? monthLabel(mes) : 'Todo el historial'}{obra ? ` · ${projectName(obra)}` : ''}</small>
        </div>
      </section>

      <div className="grid-2 grid-2--wide-left">
        <section className="card">
          <div className="card__head">
            <h3>Movimientos</h3>
            <div className="segmented segmented--sm">
              {[
                ['todos', 'Todos'],
                ['ingreso', 'Ingresos'],
                ['gasto', 'Gastos'],
              ].map(([id, l]) => (
                <button key={id} className={tipo === id ? 'is-active' : ''} onClick={() => setTipo(id)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <Empty text="No hay movimientos con estos filtros." />
          ) : (
            <ul className="mov-list">
              {shown.map((m) => (
                <li key={m.id} className="mov mov--action">
                  <span className={`mov__icon ${m.tipo === 'ingreso' ? 'is-up' : 'is-down'}`}>
                    <Icon name={m.tipo === 'ingreso' ? 'up' : 'down'} size={16} stroke={2.2} />
                  </span>
                  <div className="mov__main">
                    <strong>{m.concepto}</strong>
                    <span className="muted small">
                      {dateLabel(m.fecha)} · {m.categoria}
                      {projectName(m.projectId) ? ` · ${projectName(m.projectId)}` : ''}
                    </span>
                  </div>
                  <span className={`mov__amount ${m.tipo === 'ingreso' ? 'up' : 'down'}`}>
                    {m.tipo === 'ingreso' ? '+' : '−'}
                    {money(m.monto, cur)}
                  </span>
                  <div className="mov__tools">
                    <button className="icon-btn" onClick={() => setEditing({ ...m })} aria-label="Editar">
                      <Icon name="edit" size={16} />
                    </button>
                    <button className="icon-btn icon-btn--danger" onClick={() => setToDelete(m)} aria-label="Eliminar">
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Gastos por categoría</h3>
          </div>
          {porCategoria.length === 0 ? (
            <Empty text="Sin gastos en este periodo." />
          ) : (
            <ul className="cat-list">
              {porCategoria.map(([cat, val]) => (
                <li key={cat}>
                  <div className="cat-list__row">
                    <span>{cat}</span>
                    <strong>{money(val, cur)}</strong>
                  </div>
                  <div className="progress progress--down">
                    <span style={{ width: `${(val / t.gastos) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {editing && (
        <MovementForm initial={editing} projects={projects} cur={cur} onSave={save} onClose={() => setEditing(null)} />
      )}
      {toDelete && (
        <Confirm
          title="Eliminar movimiento"
          message={`¿Eliminar «${toDelete.concepto}» por ${money(toDelete.monto, cur)}?`}
          onConfirm={() => api.deleteMovement(toDelete.id)}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  )
}

function MovementForm({ initial, projects, cur, onSave, onClose }) {
  const [f, setF] = useState(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const isIn = f.tipo === 'ingreso'

  function setTipo(tipo) {
    setF({ ...f, tipo, categoria: CATEGORIAS[tipo].includes(f.categoria) ? f.categoria : CATEGORIAS[tipo][0] })
  }

  async function submit(e) {
    e.preventDefault()
    if (!(Number(f.monto) > 0)) return setErr('El monto debe ser mayor a cero.')
    if (!f.concepto.trim()) return setErr('Escribe un concepto o descripción.')
    if (!f.fecha) return setErr('Indica la fecha.')
    setBusy(true)
    await onSave(f)
    setBusy(false)
  }

  return (
    <Modal
      title={initial.id ? 'Editar movimiento' : isIn ? 'Nuevo ingreso' : 'Nuevo gasto'}
      subtitle={isIn ? 'Dinero que entra (ganancia)' : 'Dinero que sale (pérdida o costo)'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className={`btn ${isIn ? 'btn--up' : 'btn--down'}`} form="mov-form" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="mov-form" className="form" onSubmit={submit}>
        <div className="segmented segmented--full field--full">
          <button type="button" className={isIn ? 'is-active is-up' : ''} onClick={() => setTipo('ingreso')}>
            Ingreso
          </button>
          <button type="button" className={!isIn ? 'is-active is-down' : ''} onClick={() => setTipo('gasto')}>
            Gasto
          </button>
        </div>
        <label className="field">
          <span>Monto ({cur}) *</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={f.monto} onChange={set('monto')} placeholder="0" autoFocus />
        </label>
        <label className="field">
          <span>Fecha</span>
          <input type="date" value={f.fecha} onChange={set('fecha')} />
        </label>
        <label className="field field--full">
          <span>Concepto *</span>
          <input value={f.concepto} onChange={set('concepto')} placeholder={isIn ? 'Ej. Pago avance de obra' : 'Ej. Compra de cemento'} />
        </label>
        <label className="field">
          <span>Categoría</span>
          <select value={f.categoria} onChange={set('categoria')}>
            {CATEGORIAS[f.tipo].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Construcción</span>
          <select value={f.projectId} onChange={set('projectId')}>
            <option value="">General (sin obra)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--full">
          <span>Notas</span>
          <textarea rows="2" value={f.notas || ''} onChange={set('notas')} />
        </label>
        {err && <div className="alert alert--error field--full">{err}</div>}
      </form>
    </Modal>
  )
}
