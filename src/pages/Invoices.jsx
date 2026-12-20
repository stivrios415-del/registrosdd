import { useMemo, useState } from 'react'
import Icon from '../components/Icon'
import { Confirm } from '../components/Modal'
import { Empty } from './Dashboard'
import { todayISO } from '../lib/format'
import { invoiceTotal, lineAmount, usDate, usd } from '../lib/invoicePdf'

const DEFAULT_EMPRESA = 'GHC DRYWALL LLC'
const DEFAULT_BILL_TO = '110 Beverly Avenue\nWaterbury, Connecticut 06704'
const emptyLine = () => ({ qty: '', code: '', desc: '', price: '' })

function newInvoice(invoices) {
  const last = invoices[0]
  const numero = invoices.reduce((m, i) => Math.max(m, Number(i.numero) || 0), 0) + 1
  return {
    numero,
    fecha: todayISO(),
    empresa: last?.empresa || DEFAULT_EMPRESA,
    empresaDir: last?.empresaDir || '',
    billTo: DEFAULT_BILL_TO,
    shipTo: '',
    poNumber: '',
    terms: '',
    rep: '',
    ship: usDate(todayISO()),
    via: '',
    fob: '',
    proyecto: '',
    items: [emptyLine(), emptyLine(), emptyLine()],
    projectId: '',
    movementId: '',
  }
}

async function makePdf(inv, modo) {
  // Ventana abierta en el mismo clic para que el navegador no la bloquee
  const win = modo === 'ver' ? window.open('', '_blank') : null
  try {
    const { buildInvoicePdf } = await import('../lib/invoicePdf')
    const { doc, filename } = buildInvoicePdf(inv)
    if (win) win.location.href = doc.output('bloburl')
    else doc.save(filename)
    return true
  } catch (e) {
    win?.close()
    console.error(e)
    return false
  }
}

export default function Invoices({ data, api, notify }) {
  const { invoices = [], invoicesReady } = data
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [q, setQ] = useState('')

  if (!invoicesReady) {
    return (
      <div className="page">
        <header className="page__head">
          <div>
            <p className="eyebrow">Facturación</p>
            <h2>Recibos</h2>
          </div>
        </header>
        <div className="card load-error">
          <h3>Falta crear la tabla de recibos</h3>
          <p className="muted">
            En Supabase → SQL Editor ejecuta el archivo <code>supabase/invoices.sql</code> y vuelve a cargar la página.
          </p>
        </div>
      </div>
    )
  }

  if (editing) {
    return (
      <InvoiceEditor
        key={editing.id || 'nuevo-' + editing.numero}
        initial={editing}
        data={data}
        api={api}
        notify={notify}
        onClose={() => setEditing(null)}
      />
    )
  }

  const list = invoices.filter((i) =>
    `${i.numero} ${i.billTo} ${i.proyecto} ${i.items.map((x) => x.desc).join(' ')}`.toLowerCase().includes(q.toLowerCase()),
  )
  const mes = todayISO().slice(0, 7)
  const totalMes = invoices.filter((i) => i.fecha?.startsWith(mes)).reduce((s, i) => s + i.total, 0)
  const totalTodo = invoices.reduce((s, i) => s + i.total, 0)

  function duplicar(inv) {
    const base = newInvoice(invoices)
    setEditing({
      ...inv,
      id: undefined,
      movementId: '',
      numero: base.numero,
      fecha: base.fecha,
      ship: base.ship,
      items: inv.items.map((x) => ({ ...x })),
    })
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <p className="eyebrow">Facturación</p>
          <h2>Recibos</h2>
        </div>
        <div className="head-actions">
          <button className="btn btn--primary" onClick={() => setEditing(newInvoice(invoices))}>
            <Icon name="plus" size={18} /> Nuevo recibo
          </button>
        </div>
      </header>

      <section className="summary-strip">
        <div>
          <span className="muted small">Facturado este mes</span>
          <strong>{usd(totalMes)}</strong>
        </div>
        <div>
          <span className="muted small">Recibos emitidos</span>
          <strong>{invoices.length}</strong>
        </div>
        <div>
          <span className="muted small">Total facturado</span>
          <strong>{usd(totalTodo)}</strong>
        </div>
      </section>

      {invoices.length > 0 && (
        <div className="search">
          <Icon name="search" size={18} />
          <input placeholder="Buscar por número, cliente o descripción" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {invoices.length === 0 ? (
        <Empty text="Aún no hay recibos. Crea el primero con «Nuevo recibo»." />
      ) : list.length === 0 ? (
        <Empty text="No hay recibos que coincidan con la búsqueda." />
      ) : (
        <div className="inv-list">
          {list.map((inv) => (
            <article key={inv.id} className="inv-row">
              <div className="inv-row__num">
                <span>Invoice</span>
                <strong>#{inv.numero}</strong>
              </div>
              <div className="inv-row__main">
                <strong>{inv.billTo.split('\n')[0] || 'Sin destinatario'}</strong>
                <span className="muted small">
                  {usDate(inv.fecha)} · {inv.items.filter((x) => x.desc || x.qty).length} línea(s)
                  {inv.proyecto ? ` · ${inv.proyecto}` : ''}
                </span>
              </div>
              <div className="inv-row__total">
                <strong>{usd(inv.total)}</strong>
                {inv.movementId && <span className="pill pill--ok">En Finanzas</span>}
              </div>
              <div className="inv-row__actions">
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing(structuredClone(inv))}>
                  <Icon name="edit" size={16} /> Editar
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => makePdf(inv, 'descargar')}>
                  <Icon name="download" size={16} /> PDF
                </button>
                <button className="icon-btn" title="Duplicar" aria-label="Duplicar" onClick={() => duplicar(inv)}>
                  <Icon name="copy" size={18} />
                </button>
                <button className="icon-btn icon-btn--danger" aria-label="Eliminar" onClick={() => setToDelete(inv)}>
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {toDelete && (
        <Confirm
          title="Eliminar recibo"
          message={`¿Eliminar el Invoice #${toDelete.numero} por ${usd(toDelete.total)}?${
            toDelete.movementId ? ' También se eliminará el ingreso que generó en Finanzas.' : ''
          }`}
          onConfirm={() => api.deleteInvoice(toDelete)}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  )
}

/* ====================== Editor tipo hoja ====================== */
function InvoiceEditor({ initial, data, api, notify, onClose }) {
  const [inv, setInv] = useState(() => ({
    ...initial,
    items: initial.items?.length ? initial.items : [emptyLine()],
  }))
  const [registrar, setRegistrar] = useState(Boolean(initial.movementId))
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)

  const total = invoiceTotal(inv.items)
  const codes = useMemo(
    () => [...new Set(data.invoices.flatMap((i) => i.items.map((x) => x.code)).filter(Boolean))],
    [data.invoices],
  )

  const set = (k) => (e) => {
    setInv({ ...inv, [k]: e.target.value })
    setDirty(true)
  }
  const setItem = (idx, k, v) => {
    setInv({ ...inv, items: inv.items.map((it, i) => (i === idx ? { ...it, [k]: v } : it)) })
    setDirty(true)
  }
  const addLine = () => setInv({ ...inv, items: [...inv.items, emptyLine()] })
  const removeLine = (idx) => {
    setInv({ ...inv, items: inv.items.length > 1 ? inv.items.filter((_, i) => i !== idx) : [emptyLine()] })
    setDirty(true)
  }

  function validar() {
    if (!(Number(inv.numero) > 0)) return 'El número de recibo debe ser mayor a cero.'
    if (!inv.fecha) return 'Indica la fecha.'
    if (!inv.items.some((x) => x.desc || x.qty || x.price)) return 'Agrega al menos una línea.'
    return ''
  }

  const limpio = () => ({
    ...inv,
    numero: Number(inv.numero),
    items: inv.items.filter((x) => x.qty !== '' || x.code || x.desc || x.price !== ''),
    total,
  })

  async function guardar() {
    const err = validar()
    if (err) return notify('error', err)
    setBusy(true)
    const saved = await api.saveInvoice(limpio(), { registrar })
    setBusy(false)
    if (saved) {
      setInv({ ...saved, items: saved.items.length ? saved.items : [emptyLine()] })
      setDirty(false)
    }
    return saved
  }

  async function pdf(modo) {
    const err = validar()
    if (err) return notify('error', err)
    const ok = await makePdf(limpio(), modo)
    if (!ok) notify('error', 'No se pudo generar el PDF.')
  }

  function volver() {
    if (dirty && !window.confirm('Tienes cambios sin guardar. ¿Salir de todas formas?')) return
    onClose()
  }

  return (
    <div className="page">
      <header className="page__head">
        <div>
          <button className="link back-link" onClick={volver}>
            ← Volver a recibos
          </button>
          <h2>{inv.id ? `Invoice #${inv.numero}` : 'Nuevo recibo'}</h2>
        </div>
        <div className="head-actions">
          <button className="btn btn--ghost" onClick={() => pdf('ver')}>
            <Icon name="eye" size={18} /> Ver PDF
          </button>
          <button className="btn btn--ghost" onClick={() => pdf('descargar')}>
            <Icon name="download" size={18} /> Descargar
          </button>
          <button className="btn btn--primary" onClick={guardar} disabled={busy}>
            <Icon name="check" size={18} /> {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </header>

      {/* ---------- Hoja ---------- */}
      <div className="paper-wrap">
        <div className="paper">
          <div className="paper__top">
            <div className="paper__from">
              <input className="pin pin--company" value={inv.empresa} onChange={set('empresa')} placeholder="Nombre de la empresa" />
              <textarea
                className="pin pin--addr"
                rows={2}
                value={inv.empresaDir}
                onChange={set('empresaDir')}
                placeholder="Dirección de la empresa (opcional)"
              />
            </div>
            <div className="paper__title">
              <h3>Invoice</h3>
              <div className="pgrid pgrid--2">
                <div className="pcell">
                  <label>Date</label>
                  <input className="pin pin--center" type="date" value={inv.fecha} onChange={set('fecha')} />
                </div>
                <div className="pcell">
                  <label>Invoice #</label>
                  <input
                    className="pin pin--center"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={inv.numero}
                    onChange={set('numero')}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="paper__addr">
            <div className="pbox">
              <label>Bill To</label>
              <textarea className="pin" rows={5} value={inv.billTo} onChange={set('billTo')} />
            </div>
            <div className="pbox">
              <label>Ship To</label>
              <textarea className="pin" rows={5} value={inv.shipTo} onChange={set('shipTo')} />
            </div>
          </div>

          <div className="pgrid pgrid--info">
            {[
              ['P.O. Number', 'poNumber'],
              ['Terms', 'terms'],
              ['Rep', 'rep'],
              ['Ship', 'ship'],
              ['Via', 'via'],
              ['F.O.B.', 'fob'],
              ['Project', 'proyecto'],
            ].map(([label, k]) => (
              <div key={k} className={`pcell pcell--${k}`}>
                <label>{label}</label>
                <input className="pin pin--center" value={inv[k]} onChange={set(k)} />
              </div>
            ))}
          </div>

          <div className="pitems">
            <div className="pitems__head">
              <span>Quantity</span>
              <span>Item Code</span>
              <span>Description</span>
              <span>Price Each</span>
              <span>Amount</span>
              <span aria-hidden="true" />
            </div>
            <datalist id="item-codes">
              {codes.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {inv.items.map((it, idx) => (
              <div key={idx} className="pitems__row">
                <label className="pf pf--qty">
                  <span>Quantity</span>
                  <input
                    className="pin pin--right"
                    inputMode="decimal"
                    value={it.qty}
                    onChange={(e) => setItem(idx, 'qty', e.target.value.replace(',', '.'))}
                  />
                </label>
                <label className="pf pf--code">
                  <span>Item Code</span>
                  <input className="pin" list="item-codes" value={it.code} onChange={(e) => setItem(idx, 'code', e.target.value)} />
                </label>
                <label className="pf pf--desc">
                  <span>Description</span>
                  <input className="pin" value={it.desc} onChange={(e) => setItem(idx, 'desc', e.target.value)} />
                </label>
                <label className="pf pf--price">
                  <span>Price Each</span>
                  <input
                    className="pin pin--right"
                    inputMode="decimal"
                    value={it.price}
                    onChange={(e) => setItem(idx, 'price', e.target.value.replace(',', '.'))}
                  />
                </label>
                <div className="pf pf--amount">
                  <span>Amount</span>
                  <output>{it.qty !== '' || it.price !== '' ? lineAmount(it).toFixed(2) : ''}</output>
                </div>
                <button className="pitems__del" onClick={() => removeLine(idx)} aria-label="Quitar línea" title="Quitar línea">
                  <Icon name="x" size={14} />
                </button>
              </div>
            ))}
            {/* Relleno: continúa las columnas hasta el final de la tabla, como en el papel */}
            <div className="pitems__row pitems__fill">
              <span className="pf" />
              <span className="pf" />
              <span className="pf pf--fill-desc">
                <button className="btn btn--ghost btn--sm" onClick={addLine}>
                  <Icon name="plus" size={16} /> Agregar línea
                </button>
              </span>
              <span className="pf" />
              <span className="pf pf--amount" />
              <span />
            </div>
          </div>

          <div className="paper__total">
            <div />
            <div>
              <span>Total</span>
              <strong>{usd(total)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- Opciones ---------- */}
      <section className="card inv-options">
        <label className="check">
          <input type="checkbox" checked={registrar} onChange={(e) => (setRegistrar(e.target.checked), setDirty(true))} />
          <span>
            Registrar el total como <strong>ingreso</strong> en Finanzas
          </span>
        </label>
        {registrar && (
          <label className="field">
            <span>Construcción (opcional)</span>
            <select value={inv.projectId} onChange={set('projectId')}>
              <option value="">General (sin obra)</option>
              {data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
    </div>
  )
}
