import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from './components/Icon'
import Logo3D from './components/Logo3D'
import Login, { NewPassword } from './pages/Login'
import Dashboard from './pages/Dashboard'
import Workers from './pages/Workers'
import Projects from './pages/Projects'
import Finance from './pages/Finance'
import Reports from './pages/Reports'
import Invoices from './pages/Invoices'
import Settings from './pages/Settings'
import { supabase, supabaseConfigured } from './lib/supabase'
import * as db from './lib/db'

const NAV = [
  { id: 'resumen', label: 'Resumen', short: 'Inicio', icon: 'home' },
  { id: 'trabajadores', label: 'Trabajadores', short: 'Equipo', icon: 'users' },
  { id: 'obras', label: 'Construcciones', short: 'Obras', icon: 'building' },
  { id: 'finanzas', label: 'Finanzas', icon: 'chart' },
  { id: 'recibos', label: 'Recibos', icon: 'receipt' },
  { id: 'reportes', label: 'Reportes PDF', short: 'Reportes', icon: 'file' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', desktopOnly: true },
]

const EMPTY = { workers: [], projects: [], movements: [], invoices: [], invoicesReady: true, settings: { moneda: 'USD', empresa: 'Danilo Construcciones' } }

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = comprobando
  const [recovery, setRecovery] = useState(false)
  const [data, setData] = useState(EMPTY)
  const [loadedFor, setLoadedFor] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [toast, setToast] = useState(null)
  const [route, setRoute] = useState({ id: 'resumen', params: null })

  /* ----- Sesión ----- */
  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (!s) setData(EMPTY)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  // Carga los datos de la nube al iniciar sesión y al pulsar "Reintentar"
  const [attempt, setAttempt] = useState(0)
  const reload = () => {
    setLoadedFor(null)
    setAttempt((a) => a + 1)
  }

  useEffect(() => {
    if (!userId) return
    let alive = true
    db.loadAll()
      .then((d) => alive && (setData(d), setLoadError('')))
      .catch((e) => alive && setLoadError(e.message))
      .finally(() => alive && setLoadedFor(userId))
    return () => {
      alive = false
    }
  }, [userId, attempt])

  const loading = Boolean(userId) && loadedFor !== userId

  const notify = useCallback((type, text) => {
    setToast({ type, text, at: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  /* ----- Operaciones con la base de datos ----- */
  const api = useMemo(() => {
    const run = async (fn, okText) => {
      try {
        const r = await fn()
        if (okText) notify('ok', okText)
        return r ?? true
      } catch (e) {
        notify('error', e.message)
        return false
      }
    }
    const replace = (list, item) =>
      list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]

    return {
      saveWorker: (w) =>
        run(async () => {
          const s = await db.saveWorker(w)
          setData((d) => ({ ...d, workers: replace(d.workers, s) }))
        }, 'Trabajador guardado'),
      deleteWorker: (id) =>
        run(async () => {
          await db.deleteWorker(id)
          setData((d) => ({
            ...d,
            workers: d.workers.filter((w) => w.id !== id),
            movements: d.movements.map((m) => (m.workerId === id ? { ...m, workerId: '' } : m)),
          }))
        }, 'Trabajador eliminado'),
      saveProject: (p) =>
        run(async () => {
          const s = await db.saveProject(p)
          setData((d) => ({ ...d, projects: replace(d.projects, s) }))
        }, 'Construcción guardada'),
      deleteProject: (id) =>
        run(async () => {
          await db.deleteProject(id)
          setData((d) => ({
            ...d,
            projects: d.projects.filter((p) => p.id !== id),
            movements: d.movements.map((m) => (m.projectId === id ? { ...m, projectId: '' } : m)),
            workers: d.workers.map((w) => (w.projectId === id ? { ...w, projectId: '' } : w)),
          }))
        }, 'Construcción eliminada'),
      saveMovement: (m) =>
        run(async () => {
          const s = await db.saveMovement(m)
          setData((d) => ({ ...d, movements: replace(d.movements, s) }))
        }, 'Movimiento guardado'),
      addMovements: (list) =>
        run(async () => {
          const s = await db.addMovements(list)
          setData((d) => ({ ...d, movements: [...d.movements, ...s] }))
        }, 'Nómina registrada'),
      deleteMovement: (id) =>
        run(async () => {
          await db.deleteMovement(id)
          setData((d) => ({ ...d, movements: d.movements.filter((m) => m.id !== id) }))
        }, 'Movimiento eliminado'),
      /** Guarda un recibo. Si `registrar` es true, crea/actualiza su ingreso en Finanzas. Devuelve el recibo guardado. */
      saveInvoice: (inv, { registrar }) =>
        run(async () => {
          let movementId = inv.movementId || ''
          const firstLine = (inv.billTo || '').split('\n')[0].trim()
          if (registrar && inv.total > 0) {
            const mov = await db.saveMovement({
              id: movementId || undefined,
              tipo: 'ingreso',
              monto: inv.total,
              concepto: `Invoice #${inv.numero}${firstLine ? ` · ${firstLine}` : ''}`,
              categoria: 'Pago de cliente',
              projectId: inv.projectId,
              fecha: inv.fecha,
              notas: 'Generado desde Recibos',
            })
            movementId = mov.id
            setData((d) => ({ ...d, movements: replace(d.movements, mov) }))
          } else if (movementId) {
            await db.deleteMovement(movementId)
            const gone = movementId
            movementId = ''
            setData((d) => ({ ...d, movements: d.movements.filter((m) => m.id !== gone) }))
          }
          const saved = await db.saveInvoice({ ...inv, movementId })
          setData((d) => ({ ...d, invoices: replace(d.invoices, saved).sort((a, b) => b.numero - a.numero) }))
          return saved
        }, 'Recibo guardado'),
      deleteInvoice: (inv) =>
        run(async () => {
          await db.deleteInvoice(inv.id)
          if (inv.movementId) await db.deleteMovement(inv.movementId)
          setData((d) => ({
            ...d,
            invoices: d.invoices.filter((x) => x.id !== inv.id),
            movements: d.movements.filter((m) => m.id !== inv.movementId),
          }))
        }, 'Recibo eliminado'),
      saveSettings: (settings) =>
        run(async () => {
          await db.saveSettings(settings)
          setData((d) => ({ ...d, settings }))
        }, 'Ajustes guardados'),
      importBackup: (backup) =>
        run(async () => {
          await db.importBackup(backup)
          setData(await db.loadAll())
        }, 'Respaldo restaurado'),
      deleteAll: () =>
        run(async () => {
          await db.deleteAll()
          setData(await db.loadAll())
        }, 'Datos borrados'),
    }
  }, [notify])

  const go = useCallback((id, params = null) => {
    setRoute({ id, params })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  async function logout() {
    await db.signOut()
    setRoute({ id: 'resumen', params: null })
  }

  /* ----- Pantallas ----- */
  if (!supabaseConfigured) return <ConfigMissing />
  if (session === undefined) return <Splash />
  if (recovery && session) return <NewPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />

  const email = session.user.email
  const props = { data, api, go, params: route.params, notify, email }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar__brand">
          <Logo3D text="Danilo" size="sm" />
          <span className="sidebar__sub">{data.settings.empresa}</span>
        </div>
        <nav className="sidebar__nav">
          {NAV.map((n) => (
            <button key={n.id} className={`nav-item ${route.id === n.id ? 'is-active' : ''}`} onClick={() => go(n.id)}>
              <Icon name={n.icon} size={20} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar__user">
          <span className="avatar avatar--sm">D</span>
          <div className="sidebar__user-info">
            <strong>Danilo</strong>
            <span title={email}>{email}</span>
          </div>
          <button className="icon-btn icon-btn--light" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Logo3D text="Danilo" size="xs" />
        <div className="row-gap">
          <button
            className={`icon-btn ${route.id === 'ajustes' ? 'is-active' : ''}`}
            onClick={() => go('ajustes')}
            aria-label="Ajustes"
          >
            <Icon name="settings" size={20} />
          </button>
          <button className="icon-btn" onClick={logout} aria-label="Cerrar sesión">
            <Icon name="logout" size={20} />
          </button>
        </div>
      </header>

      <main className="content" key={route.id + JSON.stringify(route.params)}>
        {loading ? (
          <div className="loader">
            <span className="spinner" /> Cargando datos…
          </div>
        ) : loadError ? (
          <div className="card load-error">
            <h3>No se pudieron cargar los datos</h3>
            <p className="muted">{loadError}</p>
            <button className="btn btn--primary" onClick={reload}>
              Reintentar
            </button>
          </div>
        ) : (
          <>
            {route.id === 'resumen' && <Dashboard {...props} />}
            {route.id === 'trabajadores' && <Workers {...props} />}
            {route.id === 'obras' && <Projects {...props} />}
            {route.id === 'finanzas' && <Finance {...props} />}
            {route.id === 'recibos' && <Invoices {...props} />}
            {route.id === 'reportes' && <Reports {...props} />}
            {route.id === 'ajustes' && <Settings {...props} onLogout={logout} />}
          </>
        )}
      </main>

      <nav className="bottombar">
        {NAV.filter((n) => !n.desktopOnly).map((n) => (
          <button key={n.id} className={`tab ${route.id === n.id ? 'is-active' : ''}`} onClick={() => go(n.id)}>
            <Icon name={n.icon} size={22} />
            <span>{n.short || n.label}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div key={toast.at} className={`toast toast--${toast.type}`} role="status">
          <Icon name={toast.type === 'ok' ? 'check' : 'x'} size={16} stroke={2.4} />
          {toast.text}
        </div>
      )}
    </div>
  )
}

function Splash() {
  return (
    <div className="splash">
      <Logo3D text="Danilo" />
    </div>
  )
}

function ConfigMissing() {
  return (
    <div className="splash">
      <div className="card" style={{ maxWidth: 520 }}>
        <h3>Falta configurar Supabase</h3>
        <p className="muted" style={{ marginTop: 8 }}>
          Crea el archivo <code>.env.local</code> con <code>VITE_SUPABASE_URL</code> y{' '}
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (la clave publicable, nunca la secreta) y reinicia el servidor.
        </p>
      </div>
    </div>
  )
}
