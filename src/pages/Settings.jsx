import { useRef, useState } from 'react'
import Icon from '../components/Icon'
import { Confirm } from '../components/Modal'
import { MONEDAS, todayISO } from '../lib/format'
import { changeCredentials } from '../lib/db'

export default function Settings({ data, api, email, notify, onLogout }) {
  const fileRef = useRef(null)
  const [neg, setNeg] = useState(data.settings)
  const [cred, setCred] = useState({ actual: '', email, nueva: '', repetir: '' })
  const [credErr, setCredErr] = useState('')
  const [busy, setBusy] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState(null)

  async function saveNeg(e) {
    e.preventDefault()
    setBusy('neg')
    await api.saveSettings({ moneda: neg.moneda, empresa: neg.empresa.trim() || 'Danilo Construcciones' })
    setBusy('')
  }

  async function saveCred(e) {
    e.preventDefault()
    setCredErr('')
    if (!cred.actual) return setCredErr('Escribe tu contraseña actual.')
    if (cred.nueva && cred.nueva.length < 8) return setCredErr('La nueva contraseña debe tener al menos 8 caracteres.')
    if (cred.nueva !== cred.repetir) return setCredErr('Las contraseñas nuevas no coinciden.')
    setBusy('cred')
    try {
      const r = await changeCredentials(email, cred.actual, { email: cred.email, password: cred.nueva || undefined })
      setCred({ ...cred, actual: '', nueva: '', repetir: '' })
      notify(
        'ok',
        r.emailPending ? 'Revisa tu nuevo correo para confirmar el cambio.' : 'Datos de acceso actualizados.',
      )
    } catch (err) {
      setCredErr(err.message)
    } finally {
      setBusy('')
    }
  }

  function exportar() {
    const blob = new Blob([JSON.stringify({ ...data, exportado: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `danilo-respaldo-${todayISO()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  function leerArchivo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result)
        if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.projects) || !Array.isArray(parsed.movements))
          throw new Error('formato')
        setPendingImport(parsed)
      } catch {
        notify('error', 'El archivo no es un respaldo válido.')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Cuenta</p>
          <h2>Ajustes</h2>
        </div>
      </header>

      <div className="grid-2">
        <section className="card">
          <div className="card__head">
            <h3>Negocio</h3>
          </div>
          <form className="form" onSubmit={saveNeg}>
            <label className="field field--full">
              <span>Nombre del negocio</span>
              <input value={neg.empresa} onChange={(e) => setNeg({ ...neg, empresa: e.target.value })} />
            </label>
            <label className="field field--full">
              <span>Moneda</span>
              <select value={neg.moneda} onChange={(e) => setNeg({ ...neg, moneda: e.target.value })}>
                {MONEDAS.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn--primary field--full" disabled={busy === 'neg'}>
              {busy === 'neg' ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Acceso</h3>
          </div>
          <form className="form" onSubmit={saveCred}>
            <label className="field field--full">
              <span>Correo electrónico</span>
              <input
                type="email"
                inputMode="email"
                autoCapitalize="none"
                value={cred.email}
                onChange={(e) => setCred({ ...cred, email: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Nueva contraseña</span>
              <input
                type="password"
                autoComplete="new-password"
                value={cred.nueva}
                onChange={(e) => setCred({ ...cred, nueva: e.target.value })}
                placeholder="Opcional"
              />
            </label>
            <label className="field">
              <span>Repetir nueva</span>
              <input
                type="password"
                autoComplete="new-password"
                value={cred.repetir}
                onChange={(e) => setCred({ ...cred, repetir: e.target.value })}
              />
            </label>
            <label className="field field--full">
              <span>Contraseña actual *</span>
              <input
                type="password"
                autoComplete="current-password"
                value={cred.actual}
                onChange={(e) => setCred({ ...cred, actual: e.target.value })}
              />
            </label>
            {credErr && <div className="alert alert--error field--full">{credErr}</div>}
            <button className="btn btn--primary field--full" disabled={busy === 'cred'}>
              {busy === 'cred' ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Respaldo de datos</h3>
          </div>
          <p className="muted small" style={{ marginBottom: 16 }}>
            Tus datos se guardan en la nube (Supabase) y están disponibles en el celular y en el PC. Aun así puedes
            descargar una copia de seguridad cuando quieras.
          </p>
          <div className="row-gap wrap">
            <button className="btn btn--ghost" onClick={exportar}>
              <Icon name="download" size={18} /> Descargar respaldo
            </button>
            <button className="btn btn--ghost" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={18} /> Restaurar respaldo
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={leerArchivo} />
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h3>Sesión</h3>
          </div>
          <div className="row-gap wrap">
            <button className="btn btn--ghost" onClick={onLogout}>
              <Icon name="logout" size={18} /> Cerrar sesión
            </button>
            <button className="btn btn--danger-ghost" onClick={() => setResetOpen(true)}>
              <Icon name="trash" size={18} /> Borrar todos los datos
            </button>
          </div>
        </section>
      </div>

      {pendingImport && (
        <Confirm
          title="Restaurar respaldo"
          message={`Se reemplazarán TODOS los datos actuales por los del respaldo (${pendingImport.workers.length} trabajadores, ${pendingImport.projects.length} construcciones y ${pendingImport.movements.length} movimientos).`}
          confirmText="Restaurar"
          onConfirm={() => api.importBackup(pendingImport)}
          onClose={() => setPendingImport(null)}
        />
      )}

      {resetOpen && (
        <Confirm
          title="Borrar todos los datos"
          message="Se eliminarán de la nube todos los trabajadores, construcciones y movimientos. Esta acción no se puede deshacer. Descarga un respaldo antes."
          confirmText="Borrar todo"
          onConfirm={() => api.deleteAll()}
          onClose={() => setResetOpen(false)}
        />
      )}
    </div>
  )
}
