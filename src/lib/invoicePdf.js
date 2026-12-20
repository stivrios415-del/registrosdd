import { jsPDF } from 'jspdf'

/* Recibo (Invoice) con el mismo formato del modelo en papel: tamaño carta, líneas negras. */

const num = (n) =>
  (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const usd = (n) => '$' + num(n)
export const lineAmount = (it) => Math.round((Number(it.qty) || 0) * (Number(it.price) || 0) * 100) / 100
export const invoiceTotal = (items) => Math.round(items.reduce((s, it) => s + lineAmount(it), 0) * 100) / 100

export function usDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${m}/${d}/${y}`
}

const clean = (s) =>
  String(s ?? '')
    .replace(/[−–—]/g, '-')
    .replace(/[  ]/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')

export function buildInvoicePdf(inv) {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' })
  const W = doc.internal.pageSize.getWidth() // 215.9
  const L = 12
  const R = W - 12
  const items = (inv.items || []).filter((it) => it.qty || it.code || it.desc || it.price)

  // Columnas de la tabla de líneas
  const colX = [L, L + 24, L + 56, R - 64, R - 32, R] // Quantity | Item Code | Description | Price Each | Amount
  const descW = colX[3] - colX[2] - 3
  const LINE = 4.6
  const BODY_TOP = 132
  const BODY_BOTTOM = 250

  // Preparar filas (la descripción puede ocupar varias líneas)
  doc.setFont('times', 'normal')
  doc.setFontSize(10.5)
  const rows = items.map((it) => {
    const lines = doc.splitTextToSize(clean(it.desc), descW)
    return { it, lines: lines.length ? lines : [''], h: Math.max(1, lines.length) * LINE }
  })

  // Repartir filas en páginas
  const pages = [[]]
  let used = 0
  const cap = BODY_BOTTOM - BODY_TOP - 4
  for (const r of rows) {
    if (used + r.h > cap && pages[pages.length - 1].length) {
      pages.push([])
      used = 0
    }
    pages[pages.length - 1].push(r)
    used += r.h
  }

  pages.forEach((pageRows, pi) => {
    if (pi > 0) doc.addPage()
    const last = pi === pages.length - 1
    doc.setDrawColor(0)
    doc.setTextColor(0)

    // ---- Encabezado: empresa ----
    doc.setFont('times', 'normal')
    doc.setFontSize(13)
    doc.text(clean(inv.empresa), 28, 22)
    doc.setFontSize(12)
    const dir = clean(inv.empresaDir).split('\n').filter(Boolean)
    dir.forEach((l, i) => doc.text(l, 28, 31 + i * 5.5))

    // ---- "Invoice" + Date / Invoice # ----
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.text('Invoice', R - 2, 20, { align: 'right' })
    const bx = R - 68
    const by = 26
    doc.setLineWidth(0.35)
    doc.rect(bx, by, 68, 16)
    doc.line(bx, by + 6, bx + 68, by + 6)
    doc.line(bx + 34, by, bx + 34, by + 16)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.text('Date', bx + 17, by + 4.3, { align: 'center' })
    doc.text('Invoice #', bx + 51, by + 4.3, { align: 'center' })
    doc.setFont('times', 'normal')
    doc.setFontSize(10.5)
    doc.text(usDate(inv.fecha), bx + 17, by + 12.2, { align: 'center' })
    doc.text(String(inv.numero ?? ''), bx + 51, by + 12.2, { align: 'center' })

    // ---- Bill To / Ship To ----
    const box = (x, title, text) => {
      const y = 52
      const w = 86
      const h = 44
      doc.rect(x, y, w, h)
      doc.line(x, y + 7, x + w, y + 7)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.text(title, x + 4, y + 4.9)
      doc.setFont('times', 'normal')
      doc.setFontSize(10.5)
      const lines = clean(text)
        .split('\n')
        .flatMap((l) => doc.splitTextToSize(l, w - 6))
        .slice(0, 7)
      lines.forEach((l, i) => doc.text(l, x + 2.5, y + 12 + i * 4.4))
    }
    box(L + 8, 'Bill To', inv.billTo)
    box(R - 86, 'Ship To', inv.shipTo)

    // ---- Fila de datos: P.O. Number, Terms, Rep, Ship, Via, F.O.B., Project ----
    const iy = 104
    const infoCols = [
      ['P.O. Number', inv.poNumber, 30],
      ['Terms', inv.terms, 34],
      ['Rep', inv.rep, 13],
      ['Ship', inv.ship, 26],
      ['Via', inv.via, 24],
      ['F.O.B.', inv.fob, 35],
      ['Project', inv.proyecto, 0],
    ]
    const fixed = infoCols.reduce((s, c) => s + c[2], 0)
    infoCols[6][2] = R - L - fixed
    doc.rect(L, iy, R - L, 16)
    doc.line(L, iy + 7, R, iy + 7)
    let x = L
    infoCols.forEach(([label, value, w], i) => {
      if (i > 0) doc.line(x, iy, x, iy + 16)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9.5)
      doc.text(label, x + w / 2, iy + 4.9, { align: 'center' })
      doc.setFont('times', 'normal')
      doc.setFontSize(10)
      const v = doc.splitTextToSize(clean(value), w - 3)[0] || ''
      doc.text(v, x + w / 2, iy + 12.5, { align: 'center' })
      x += w
    })

    // ---- Tabla de líneas ----
    const ty = 124
    doc.rect(L, ty, R - L, BODY_BOTTOM - ty)
    doc.line(L, ty + 7, R, ty + 7)
    for (let i = 1; i < colX.length - 1; i++) doc.line(colX[i], ty, colX[i], BODY_BOTTOM)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    ;['Quantity', 'Item Code', 'Description', 'Price Each', 'Amount'].forEach((h, i) =>
      doc.text(h, (colX[i] + colX[i + 1]) / 2, ty + 4.9, { align: 'center' }),
    )

    doc.setFont('times', 'normal')
    doc.setFontSize(10.5)
    let y = BODY_TOP + 3
    for (const { it, lines, h } of pageRows) {
      if (it.qty !== '' && it.qty != null) doc.text(String(it.qty), colX[1] - 1.5, y, { align: 'right' })
      doc.text(doc.splitTextToSize(clean(it.code), colX[2] - colX[1] - 3)[0] || '', colX[1] + 1.5, y)
      doc.text(lines, colX[2] + 1.5, y, { lineHeightFactor: LINE / (10.5 * 0.3528) })
      if (it.price !== '' && it.price != null) doc.text(num(it.price), colX[4] - 2, y, { align: 'right' })
      if (it.qty || it.price) doc.text(num(lineAmount(it)), colX[5] - 2, y, { align: 'right' })
      y += h
    }

    // ---- Total ----
    const fy = BODY_BOTTOM
    doc.rect(L, fy, R - L, 15)
    doc.line(colX[3], fy, colX[3], fy + 15)
    if (last) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(16)
      doc.text('Total', colX[3] + 6, fy + 9.6)
      doc.setFont('times', 'normal')
      doc.setFontSize(11)
      doc.text(usd(invoiceTotal(items)), R - 2.5, fy + 9.6, { align: 'right' })
    } else {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(9)
      doc.text('Continued on next page', colX[3] + 6, fy + 9.6)
    }
    if (pages.length > 1) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text(`Page ${pi + 1} of ${pages.length}`, R, fy + 21, { align: 'right' })
    }
  })

  const name = clean(inv.empresa).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return { doc, filename: `Invoice-${inv.numero}-${name || 'recibo'}.pdf` }
}
