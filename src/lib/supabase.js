import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigured = Boolean(url && key && !key.startsWith('sb_secret_'))

if (key?.startsWith('sb_secret_')) {
  // Nunca se debe usar la clave secreta en el navegador.
  console.error('VITE_SUPABASE_PUBLISHABLE_KEY contiene una clave SECRETA. Usa la clave publicable (sb_publishable_…).')
}

export const supabase = supabaseConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null
