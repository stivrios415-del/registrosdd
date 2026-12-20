import { useState } from 'react'
import Logo3D from '../components/Logo3D'
import Icon from '../components/Icon'
import { sendPasswordReset, setNewPassword, signIn } from '../lib/db'

const YEAR = new Date().getFullYear()

export default function Login() {
  const [mode, setMode] = useState('login') // login | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Escribe un correo electrónico válido.')
    if (mode === 'login' && !password) return setError('Escribe tu contraseña.')
    setBusy(true)
    try {
      if (mode === 'login') await signIn(email, password)
      else {
        await sendPasswordReset(email)
        setInfo('Te enviamos un correo con un enlace para crear una nueva contraseña.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <LoginShell>
      <form className="login__card" onSubmit={submit} noValidate>
        <h1 className="login__title">{mode === 'login' ? 'Iniciar sesión' : 'Recuperar contraseña'}</h1>
        <p className="muted small login__sub">
          {mode === 'login'
            ? 'Bienvenido. Ingresa tus datos para continuar.'
            : 'Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.'}
        </p>

        <label className="field">
          <span>Correo electrónico</span>
          <div className="input-icon">
            <Icon name="mail" size={18} />
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              placeholder="tucorreo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </label>

        {mode === 'login' && (
          <label className="field">
            <span>Contraseña</span>
            <div className="input-icon">
              <Icon name="lock" size={18} />
              <input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-icon__btn"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>
          </label>
        )}

        {error && <div className="alert alert--error">{error}</div>}
        {info && <div className="alert alert--ok">{info}</div>}

        <button className="btn btn--primary btn--block btn--lg" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : 'Enviar enlace'}
        </button>

        <button
          type="button"
          className="link login__switch"
          onClick={() => {
            setMode(mode === 'login' ? 'reset' : 'login')
            setError('')
            setInfo('')
          }}
        >
          {mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver a iniciar sesión'}
        </button>
      </form>
    </LoginShell>
  )
}

/** Pantalla que aparece al abrir el enlace de recuperación del correo. */
export function NewPassword({ onDone }) {
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (p1.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (p1 !== p2) return setError('Las contraseñas no coinciden.')
    setBusy(true)
    try {
      await setNewPassword(p1)
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <LoginShell>
      <form className="login__card" onSubmit={submit} noValidate>
        <h1 className="login__title">Nueva contraseña</h1>
        <p className="muted small login__sub">Elige la nueva contraseña para tu cuenta.</p>
        <label className="field">
          <span>Nueva contraseña</span>
          <input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
        </label>
        <label className="field">
          <span>Repetir contraseña</span>
          <input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
        </label>
        {error && <div className="alert alert--error">{error}</div>}
        <button className="btn btn--primary btn--block btn--lg" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar y entrar'}
        </button>
      </form>
    </LoginShell>
  )
}

function LoginShell({ children }) {
  return (
    <div className="login">
      <div className="login__bg" aria-hidden="true" />
      <main className="login__wrap">
        <Logo3D text="Danilo" />
        <p className="login__tag">Registro de Negocio</p>
        {children}
        <p className="login__foot">© {YEAR} Danilo · Uso privado</p>
      </main>
    </div>
  )
}
