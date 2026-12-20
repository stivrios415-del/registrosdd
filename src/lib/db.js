import { supabase } from './supabase'

/* ---------- Conversión filas (snake_case) <-> app (camelCase) ---------- */
const nn = (v) => (v === '' || v === undefined ? null : v)

const fromProject = (r) => ({
  id: r.id,
  nombre: r.nombre,
  cliente: r.cliente || '',
  ubicacion: r.ubicacion || '',
  valor: Number(r.valor) || 0,
  estado: r.estado,
  fechaInicio: r.fecha_inicio || '',
  notas: r.notas || '',
})
const toProject = (p) => ({
  nombre: p.nombre,
  cliente: p.cliente || '',
  ubicacion: p.ubicacion || '',
  valor: Number(p.valor) || 0,
  estado: p.estado || 'En curso',
  fecha_inicio: nn(p.fechaInicio),
  notas: p.notas || '',
})

const fromWorker = (r) => ({
  id: r.id,
  nombre: r.nombre,
  cargo: r.cargo || '',
  documento: r.documento || '',
  telefono: r.telefono || '',
  salario: Number(r.salario) || 0,
  fechaIngreso: r.fecha_ingreso || '',
  projectId: r.project_id || '',
  activo: r.activo,
  notas: r.notas || '',
})
const toWorker = (w) => ({
  nombre: w.nombre,
  cargo: w.cargo || '',
  documento: w.documento || '',
  telefono: w.telefono || '',
  salario: Number(w.salario) || 0,
  fecha_ingreso: nn(w.fechaIngreso),
  project_id: nn(w.projectId),
  activo: w.activo !== false,
  notas: w.notas || '',
})

const fromMovement = (r) => ({
  id: r.id,
  tipo: r.tipo,
  monto: Number(r.monto) || 0,
  concepto: r.concepto,
  categoria: r.categoria || '',
  projectId: r.project_id || '',
  workerId: r.worker_id || '',
  nominaMes: r.nomina_mes || '',
  fecha: r.fecha,
  notas: r.notas || '',
  creado: Date.parse(r.created_at) || 0,
})
const toMovement = (m) => ({
  tipo: m.tipo,
  monto: Number(m.monto) || 0,
  concepto: m.concepto,
  categoria: m.categoria || '',
  project_id: nn(m.projectId),
  worker_id: nn(m.workerId),
  nomina_mes: nn(m.nominaMes),
  fecha: m.fecha,
  notas: m.notas || '',
})

const DEFAULT_SETTINGS = { moneda: 'USD', empresa: 'Danilo Construcciones' }

function check({ data, error }) {
  if (error) throw new Error(traducir(error))
  return data
}

function traducir(error) {
  const msg = error?.message || String(error)
  if (/movements_nomina_unica|duplicate key/i.test(msg)) return 'Ese pago de nómina ya estaba registrado.'
  if (/relation .* does not exist|Could not find the table/i.test(msg))
    return 'Las tablas no existen en Supabase. Ejecuta el archivo supabase/schema.sql en el SQL Editor.'
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sin conexión con el servidor. Revisa tu internet.'
  if (/JWT|not authenticated|permission denied/i.test(msg)) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  return msg
}

/* ---------- Carga inicial ---------- */
export async function loadAll() {
  const [p, w, m, s] = await Promise.all([
    supabase.from('projects').select('*').order('created_at'),
    supabase.from('workers').select('*').order('nombre'),
    supabase.from('movements').select('*').order('fecha', { ascending: false }),
    supabase.from('settings').select('*').maybeSingle(),
  ])
  // Los recibos se cargan aparte: si la tabla aún no existe, el resto de la app sigue funcionando
  const inv = await supabase.from('invoices').select('*').order('numero', { ascending: false })
  return {
    projects: check(p).map(fromProject),
    workers: check(w).map(fromWorker),
    movements: check(m).map(fromMovement),
    settings: { ...DEFAULT_SETTINGS, ...(check(s) ? { moneda: s.data.moneda, empresa: s.data.empresa } : {}) },
    invoices: inv.error ? [] : inv.data.map(fromInvoice),
    invoicesReady: !inv.error,
  }
}

/* ---------- Recibos (invoices) ---------- */
const fromInvoice = (r) => ({
  id: r.id,
  numero: r.numero,
  fecha: r.fecha,
  empresa: r.empresa || '',
  empresaDir: r.empresa_dir || '',
  billTo: r.bill_to || '',
  shipTo: r.ship_to || '',
  poNumber: r.po_number || '',
  terms: r.terms || '',
  rep: r.rep || '',
  ship: r.ship || '',
  via: r.via || '',
  fob: r.fob || '',
  proyecto: r.proyecto || '',
  items: Array.isArray(r.items) ? r.items : [],
  total: Number(r.total) || 0,
  projectId: r.project_id || '',
  movementId: r.movement_id || '',
})
const toInvoice = (i) => ({
  numero: Number(i.numero),
  fecha: i.fecha,
  empresa: i.empresa || '',
  empresa_dir: i.empresaDir || '',
  bill_to: i.billTo || '',
  ship_to: i.shipTo || '',
  po_number: i.poNumber || '',
  terms: i.terms || '',
  rep: i.rep || '',
  ship: i.ship || '',
  via: i.via || '',
  fob: i.fob || '',
  proyecto: i.proyecto || '',
  items: i.items || [],
  total: Number(i.total) || 0,
  project_id: nn(i.projectId),
  movement_id: nn(i.movementId),
})

export async function saveInvoice(inv) {
  const row = toInvoice(inv)
  const q = inv.id
    ? supabase.from('invoices').update(row).eq('id', inv.id).select().single()
    : supabase.from('invoices').insert(row).select().single()
  const { data, error } = await q
  if (error) {
    if (/invoices_user_id_numero_key|duplicate key/i.test(error.message))
      throw new Error(`Ya existe un recibo con el número ${inv.numero}.`)
    throw new Error(traducir(error))
  }
  return fromInvoice(data)
}

export const deleteInvoice = (id) => remove('invoices', id)

/* ---------- CRUD genérico ---------- */
async function upsert(table, to, from, obj) {
  const row = to(obj)
  const q = obj.id
    ? supabase.from(table).update(row).eq('id', obj.id).select().single()
    : supabase.from(table).insert(row).select().single()
  return from(check(await q))
}

async function remove(table, id) {
  check(await supabase.from(table).delete().eq('id', id))
}

export const saveProject = (p) => upsert('projects', toProject, fromProject, p)
export const deleteProject = (id) => remove('projects', id)
export const saveWorker = (w) => upsert('workers', toWorker, fromWorker, w)
export const deleteWorker = (id) => remove('workers', id)
export const saveMovement = (m) => upsert('movements', toMovement, fromMovement, m)
export const deleteMovement = (id) => remove('movements', id)

export async function addMovements(list) {
  if (!list.length) return []
  return check(await supabase.from('movements').insert(list.map(toMovement)).select()).map(fromMovement)
}

export async function saveSettings(settings) {
  const { data: u } = await supabase.auth.getUser()
  check(
    await supabase
      .from('settings')
      .upsert({ user_id: u.user.id, moneda: settings.moneda, empresa: settings.empresa, updated_at: new Date().toISOString() }),
  )
}

/* ---------- Borrar todo / restaurar respaldo ---------- */
export async function deleteAll() {
  // Los filtros son obligatorios en delete; RLS limita al usuario actual.
  check(await supabase.from('movements').delete().not('id', 'is', null))
  check(await supabase.from('workers').delete().not('id', 'is', null))
  check(await supabase.from('projects').delete().not('id', 'is', null))
}

/** Restaura un respaldo JSON (de la versión local o de esta). Reemplaza todos los datos. */
export async function importBackup(backup) {
  await deleteAll()
  const projMap = {}
  for (const p of backup.projects || []) {
    const saved = await saveProject({ ...p, id: undefined })
    projMap[p.id] = saved.id
  }
  const workerMap = {}
  const workerRows = (backup.workers || []).map((w) => ({ ...w, id: undefined, projectId: projMap[w.projectId] || '' }))
  if (workerRows.length) {
    const saved = check(await supabase.from('workers').insert(workerRows.map(toWorker)).select())
    ;(backup.workers || []).forEach((w, i) => (workerMap[w.id] = saved[i]?.id))
  }
  const movRows = (backup.movements || []).map((m) => ({
    ...m,
    id: undefined,
    projectId: projMap[m.projectId] || '',
    workerId: workerMap[m.workerId] || '',
  }))
  for (let i = 0; i < movRows.length; i += 500) await addMovements(movRows.slice(i, i + 500))
  if (backup.settings) await saveSettings({ ...DEFAULT_SETTINGS, ...backup.settings })
}

/* ---------- Autenticación ---------- */
export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) {
    if (/Invalid login credentials/i.test(error.message)) throw new Error('Correo o contraseña incorrectos.')
    if (/Email not confirmed/i.test(error.message)) throw new Error('Tu correo aún no está confirmado. Revisa tu bandeja de entrada.')
    throw new Error(traducir(error))
  }
}

export const signOut = () => supabase.auth.signOut()

export async function sendPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin,
  })
  if (error) throw new Error(traducir(error))
}

export async function changeCredentials(currentEmail, currentPassword, { email, password }) {
  // Se verifica la contraseña actual antes de cambiar nada
  const { error: e1 } = await supabase.auth.signInWithPassword({ email: currentEmail, password: currentPassword })
  if (e1) throw new Error('La contraseña actual no es correcta.')
  const patch = {}
  if (email && email.trim().toLowerCase() !== currentEmail) patch.email = email.trim().toLowerCase()
  if (password) patch.password = password
  if (!Object.keys(patch).length) return { emailPending: false }
  const { error } = await supabase.auth.updateUser(patch)
  if (error) throw new Error(traducir(error))
  return { emailPending: Boolean(patch.email) }
}

export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(traducir(error))
}
