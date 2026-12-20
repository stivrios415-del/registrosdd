import { useState } from 'react'
import Icon from '../components/Icon'
import Modal, { Confirm } from '../components/Modal'
import { Empty } from './Dashboard'
import { ESTADOS, projectStats } from '../lib/calc'
import { dateLabel, money, todayISO } from '../lib/format'

const blank = () => ({
  nombre: '',
  cliente: '',
  ubicacion: '',
  valor: '',
  estado: 'En curso',
  fechaInicio: todayISO(),
  notas: '',
})

export default function Projects({ data, api, go }) {
  const { projects, movements, workers, settings } = data
  const cur = settings.moneda
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [estado, setEstado] = useState('Todas')

  const rows = projects.map((p) => ({ p, s: projectStats(p, movements) }))
  const totalValor = rows.reduce((a, r) => a + r.s.valor, 0)
  const totalIn = rows.reduce((a, r) => a + r.s.ingresos, 0)
  const totalOut = rows.reduce((a, r) => a + r.s.gastos, 0)
  const visible = rows.filter((r) => estado === 'Todas' || r.p.estado === estado)

  async function save(form) {
    const ok = await api.saveProject({ ...form, nombre: form.nombre.trim(), valor: Number(form.valor) || 0 })
    if (ok) setEditing(null)
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Obras</p>
          <h2>Construcciones</h2>
        </div>
        <div className="head-actions">
          <button className="btn btn--primary" onClick={() => setEditing(blank())}>
            <Icon name="plus" size={18} /> Nueva construcción
          </button>
        </div>
      </header>

      <section className="total-banner">
        <div>
          <span>Total del dinero en construcciones</span>
          <strong>{money(totalValor, cur)}</strong>
        </div>
        <div className="total-banner__side">
          <div>
            <span>Cobrado</span>
            <strong>{money(totalIn, cur)}</strong>
          </div>
          <div>
            <span>Gastado</span>
            <strong>{money(totalOut, cur)}</strong>
          </div>
          <div>
            <span>Por cobrar</span>
            <strong>{money(Math.max(0, totalValor - totalIn), cur)}</strong>
          </div>
        </div>
      </section>

      {projects.length > 0 && (
        <div className="chips">
          {['Todas', ...ESTADOS].map((e) => (
            <button key={e} className={`chip ${estado === e ? 'is-active' : ''}`} onClick={() => setEstado(e)}>
              {e}
            </button>
          ))}
        </div>
      )}

      {projects.length === 0 ? (
        <Empty text="Registra tu primera construcción con su valor total para llevar el control." />
      ) : visible.length === 0 ? (
        <Empty text="No hay construcciones con ese estado." />
      ) : (
        <div className="cards-grid cards-grid--wide">
          {visible.map(({ p, s }) => {
            const equipo = workers.filter((w) => w.projectId === p.id && w.activo !== false).length
            return (
              <article key={p.id} className="obra">
                <div className="obra__head">
                  <div>
                    <h4>{p.nombre}</h4>
                    <p className="muted small">
                      {p.cliente ? `${p.cliente} · ` : ''}Inicio {dateLabel(p.fechaInicio)}
                    </p>
                  </div>
                  <span className={`pill ${p.estado === 'Terminada' ? 'pill--ok' : p.estado === 'Pausada' ? 'pill--warn' : 'pill--info'}`}>
                    {p.estado}
                  </span>
                </div>
                {p.ubicacion && (
                  <p className="obra__loc muted small">
                    <Icon name="map" size={14} /> {p.ubicacion}
                  </p>
                )}
                <div className="obra__value">
                  <span className="muted small">Valor de la obra</span>
                  <strong>{money(s.valor, cur)}</strong>
                </div>
                <div className="progress" title={`Cobrado ${s.avance.toFixed(0)}%`}>
                  <span style={{ width: `${s.avance}%` }} />
                </div>
                <p className="muted small">Cobrado {s.avance.toFixed(0)}% del valor</p>
                <div className="obra__nums">
                  <div>
                    <span className="muted small">Ingresos</span>
                    <strong className="up">{money(s.ingresos, cur)}</strong>
                  </div>
                  <div>
                    <span className="muted small">Gastos</span>
                    <strong className="down">{money(s.gastos, cur)}</strong>
                  </div>
                  <div>
                    <span className="muted small">{s.balance >= 0 ? 'Ganancia' : 'Pérdida'}</span>
                    <strong className={s.balance >= 0 ? 'up' : 'down'}>{money(s.balance, cur)}</strong>
                  </div>
                </div>
                <div className="person__actions">
                  <span className="muted small">
                    <Icon name="users" size={14} /> {equipo} trabajador(es)
                  </span>
                  <div className="row-gap">
                    <button className="btn btn--ghost btn--sm" onClick={() => go('finanzas', { projectId: p.id })}>
                      Movimientos
                    </button>
                    <button className="icon-btn" onClick={() => setEditing({ ...p })} aria-label="Editar">
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn icon-btn--danger" onClick={() => setToDelete(p)} aria-label="Eliminar">
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {editing && <ProjectForm initial={editing} cur={cur} onSave={save} onClose={() => setEditing(null)} />}
      {toDelete && (
        <Confirm
          title="Eliminar construcción"
          message={`¿Eliminar «${toDelete.nombre}»? Sus movimientos quedarán en Finanzas sin obra asignada.`}
          onConfirm={() => api.deleteProject(toDelete.id)}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  )
}

function ProjectForm({ initial, cur, onSave, onClose }) {
  const [f, setF] = useState(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!f.nombre.trim()) return setErr('El nombre de la obra es obligatorio.')
    if (f.valor === '' || Number(f.valor) < 0) return setErr('Indica el valor total de la construcción.')
    setBusy(true)
    await onSave(f)
    setBusy(false)
  }

  return (
    <Modal
      title={initial.id ? 'Editar construcción' : 'Nueva construcción'}
      subtitle="Valor total y datos de la obra"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn--primary" form="project-form" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="project-form" className="form" onSubmit={submit}>
        <label className="field field--full">
          <span>Nombre de la obra *</span>
          <input value={f.nombre} onChange={set('nombre')} placeholder="Ej. Casa Familia Gómez" autoFocus />
        </label>
        <label className="field">
          <span>Valor total ({cur}) *</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={f.valor} onChange={set('valor')} placeholder="0" />
        </label>
        <label className="field">
          <span>Estado</span>
          <select value={f.estado} onChange={set('estado')}>
            {ESTADOS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Cliente</span>
          <input value={f.cliente} onChange={set('cliente')} />
        </label>
        <label className="field">
          <span>Fecha de inicio</span>
          <input type="date" value={f.fechaInicio} onChange={set('fechaInicio')} />
        </label>
        <label className="field field--full">
          <span>Ubicación</span>
          <input value={f.ubicacion} onChange={set('ubicacion')} />
        </label>
        <label className="field field--full">
          <span>Notas</span>
          <textarea rows="2" value={f.notas} onChange={set('notas')} />
        </label>
        {err && <div className="alert alert--error field--full">{err}</div>}
      </form>
    </Modal>
  )
}
