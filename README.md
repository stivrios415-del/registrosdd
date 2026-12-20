# Danilo · Registro de Negocio

Aplicación web (React + Vite + Supabase) para llevar el control de un negocio de construcción.

- **Inicio de sesión** con correo y contraseña (Supabase Auth), con recuperación de contraseña por correo.
- **Trabajadores**: cargo, teléfono, fecha de ingreso, obra asignada y **pago mensual**. *Pagar nómina* registra los pagos del mes como gasto (sin duplicar).
- **Construcciones**: valor total de cada obra, estado, cobrado, gastado y por cobrar.
- **Finanzas**: ingresos (ganancias) y gastos (pérdidas) por mes y por obra.
- **Recibos (Invoices)**: hoja editable con el formato del recibo en papel (Bill To, Ship To, P.O., líneas con
  cantidad × precio y total automático), numeración automática, PDF tamaño carta y opción de registrarlo como ingreso.
- **Reportes PDF** a color: financiero general, ganancias y pérdidas detallado, trabajadores y nómina, construcciones.
- Diseño para PC y celular (sin zoom al escribir en el móvil).

## Configuración

1. **Base de datos**: en Supabase → *SQL Editor* → pega y ejecuta [`supabase/schema.sql`](supabase/schema.sql)
   y después [`supabase/invoices.sql`](supabase/invoices.sql) (recibos).
2. **Usuario**: Supabase → *Authentication → Users → Add user → Create new user* (marca *Auto Confirm User*).
   Después, en *Authentication → Sign In / Providers*, desactiva **Allow new users to sign up** para que nadie más pueda registrarse.
3. **Variables de entorno** (copia `.env.example` como `.env.local`):

   ```
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   ⚠️ Usa solo la clave **publicable**. La clave secreta (`sb_secret_...`) nunca debe ir en la web.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # versión final en dist/
```

## Despliegue en Vercel

Framework *Vite* (detectado automáticamente). Agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en
*Settings → Environment Variables*. En Supabase → *Authentication → URL Configuration*, pon la URL de Vercel como
*Site URL* para que funcionen los enlaces de recuperación de contraseña.
