import { useState } from 'react'
import Icon from '../components/Icon'
import Modal, { Confirm } from '../components/Modal'
import { Empty } from './Dashboard'
import { payroll } from '../lib/calc'
import { currentMonthKey, dateLabel, initials, money, monthKey, monthLabel, todayISO } from '../lib/format'

const blank = () => ({
  nombre: '',
  cargo: '',
  documento: '',
  telefono: '',
  salario: '',
  fechaIngreso: todayISO(),
  projectId: '',
  activo: true,
  notas: '',
})

export default function Workers({ data, api }) {
  const { workers, projects, movements, settings } = data
  const cur = settings.moneda
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null) // objeto del formulario
  const [toDelete, setToDelete] = useState(null)
  const [payOpen, setPayOpen] = useState(false)

  const list = workers
    .filter((w) => `${w.nombre} ${w.cargo} ${w.documento}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.activo !== false) - (a.activo !== false) || a.nombre.localeCompare(b.nombre))

  const nomina = payroll(workers)
  const activos = workers.filter((w) => w.activo !== false)

  async function save(form) {
    const ok = await api.saveWorker({ ...form, nombre: form.nombre.trim(), salario: Number(form.salario) || 0 })
    if (ok) setEditing(null)
  }

  const projectName = (id) => projects.find((p) => p.id === id)?.nombre

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Personal</p>
          <h2>Trabajadores</h2>
        </div>
        <div className="head-actions">
          <button className="btn btn--ghost" onClick={() => setPayOpen(true)} disabled={activos.length === 0}>
            <Icon name="cash" size={18} /> Pagar nómina
          </button>
          <button className="btn btn--primary" onClick={() => setEditing(blank())}>
            <Icon name="plus" size={18} /> Nuevo trabajador
          </button>
        </div>
      </header>

      <section className="summary-strip">
        <div>
          <span className="muted small">Nómina mensual total</span>
          <strong>{money(nomina, cur)}</strong>
        </div>
        <div>
          <span className="muted small">Activos</span>
          <strong>{activos.length}</strong>
        </div>
        <div>
          <span className="muted small">Costo anual estimado</span>
          <strong>{money(nomina * 12, cur)}</strong>
        </div>
      </section>

      {workers.length > 0 && (
        <div className="search">
          <Icon name="search" size={18} />
          <input placeholder="Buscar por nombre, cargo o documento" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {workers.length === 0 ? (
        <Empty text="Registra a tu primer trabajador con el botón «Nuevo trabajador»." />
      ) : list.length === 0 ? (
        <Empty text="No hay resultados para tu búsqueda." />
      ) : (
        <div className="cards-grid">
          {list.map((w) => (
            <article key={w.id} className={`person ${w.activo === false ? 'is-off' : ''}`}>
              <div className="person__top">
                <span className="avatar">{initials(w.nombre)}</span>
                <div className="person__id">
                  <strong>{w.nombre}</strong>
                  <span className="muted small">{w.cargo || 'Sin cargo'}</span>
                </div>
                <span className={`pill ${w.activo === false ? 'pill--muted' : 'pill--ok'}`}>
                  {w.activo === false ? 'Inactivo' : 'Activo'}
                </span>
              </div>
              <div className="person__pay">
                <span className="muted small">Pago mensual</span>
                <strong>{money(w.salario, cur)}</strong>
              </div>
              <ul className="person__meta">
                {w.telefono && (
                  <li>
                    <Icon name="phone" size={14} /> {w.telefono}
                  </li>
                )}
                <li>
                  <Icon name="calendar" size={14} /> Desde {dateLabel(w.fechaIngreso)}
                </li>
                {projectName(w.projectId) && (
                  <li>
                    <Icon name="building" size={14} /> {projectName(w.projectId)}
                  </li>
                )}
              </ul>
              <div className="person__actions">
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...w })}>
                  <Icon name="edit" size={16} /> Editar
                </button>
                <button className="icon-btn icon-btn--danger" onClick={() => setToDelete(w)} aria-label="Eliminar">
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && <WorkerForm initial={editing} projects={projects} cur={cur} onSave={save} onClose={() => setEditing(null)} />}

      {toDelete && (
        <Confirm
          title="Eliminar trabajador"
          message={`¿Seguro que deseas eliminar a ${toDelete.nombre}? Los pagos ya registrados en Finanzas se conservarán.`}
          onConfirm={() => api.deleteWorker(toDelete.id)}
          onClose={() => setToDelete(null)}
        />
      )}

      {payOpen && (
        <PayrollModal workers={activos} movements={movements} cur={cur} api={api} onClose={() => setPayOpen(false)} />
      )}
    </div>
  )
}

function WorkerForm({ initial, projects, cur, onSave, onClose }) {
  const [f, setF] = useState(initial)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!f.nombre.trim()) return setErr('El nombre es obligatorio.')
    if (f.salario === '' || Number(f.salario) < 0) return setErr('Indica cuánto le pagas al mes.')
    setBusy(true)
    await onSave(f)
    setBusy(false)
  }

  return (
    <Modal
      title={initial.id ? 'Editar trabajador' : 'Nuevo trabajador'}
      subtitle="Datos personales y pago mensual"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn--primary" form="worker-form" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="worker-form" className="form" onSubmit={submit}>
        <label className="field field--full">
          <span>Nombre completo *</span>
          <input value={f.nombre} onChange={set('nombre')} placeholder="Ej. Juan Pérez" autoFocus />
        </label>
        <label className="field">
          <span>Cargo</span>
          <input value={f.cargo} onChange={set('cargo')} placeholder="Albañil, maestro de obra…" />
        </label>
        <label className="field">
          <span>Pago mensual ({cur}) *</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={f.salario} onChange={set('salario')} placeholder="0" />
        </label>
        <label className="field">
          <span>Documento / ID</span>
          <input value={f.documento} onChange={set('documento')} />
        </label>
        <label className="field">
          <span>Teléfono</span>
          <input type="tel" inputMode="tel" value={f.telefono} onChange={set('telefono')} />
        </label>
        <label className="field">
          <span>Fecha de ingreso</span>
          <input type="date" value={f.fechaIngreso} onChange={set('fechaIngreso')} />
        </label>
        <label className="field">
          <span>Obra asignada</span>
          <select value={f.projectId} onChange={set('projectId')}>
            <option value="">Sin asignar</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--full">
          <span>Notas</span>
          <textarea rows="2" value={f.notas} onChange={set('notas')} />
        </label>
        <label className="check field--full">
          <input type="checkbox" checked={f.activo !== false} onChange={set('activo')} />
          <span>Trabajador activo (se incluye en la nómina)</span>
        </label>
        {err && <div className="alert alert--error field--full">{err}</div>}
      </form>
    </Modal>
  )
}

function PayrollModal({ workers, movements, cur, api, onClose }) {
  const [mes, setMes] = useState(currentMonthKey())
  const [busy, setBusy] = useState(false)
  const paidIds = new Set(
    movements.filter((m) => m.workerId && monthKey(m.nominaMes || m.fecha) === mes).map((m) => m.workerId),
  )
  const pending = workers.filter((w) => !paidIds.has(w.id))
  const total = pending.reduce((s, w) => s + (Number(w.salario) || 0), 0)

  async function pay() {
    const fecha = mes === currentMonthKey() ? todayISO() : `${mes}-28`
    const nuevos = pending.map((w) => ({
      tipo: 'gasto',
      monto: Number(w.salario) || 0,
      concepto: `Nómina · ${w.nombre}`,
      categoria: 'Nómina',
      projectId: w.projectId || '',
      fecha,
      nominaMes: mes,
      workerId: w.id,
    }))
    setBusy(true)
    const ok = await api.addMovements(nuevos)
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal
      title="Pagar nómina"
      subtitle="Registra el pago de los trabajadores activos como gasto"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn--primary" onClick={pay} disabled={pending.length === 0 || busy}>
            {busy ? 'Registrando…' : `Registrar ${money(total, cur)}`}
          </button>
        </>
      }
    >
      <label className="field">
        <span>Mes de la nómina</span>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value || currentMonthKey())} />
      </label>
      <p className="muted small" style={{ margin: '12px 0 8px' }}>
        {monthLabel(mes)} · {pending.length} pendiente(s), {workers.length - pending.length} ya pagado(s)
      </p>
      <ul className="pay-list">
        {workers.map((w) => (
          <li key={w.id} className={paidIds.has(w.id) ? 'is-paid' : ''}>
            <span>{w.nombre}</span>
            <span>
              {paidIds.has(w.id) ? (
                <span className="pill pill--ok">
                  <Icon name="check" size={12} /> Pagado
                </span>
              ) : (
                money(w.salario, cur)
              )}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
