import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { payroll, projectStats, totals } from './calc'
import { dateLabel, money as moneyRaw, monthLabel, todayISO } from './format'

/* ---------- Paleta ---------- */
const C = {
  navy: [20, 34, 58],
  navy2: [42, 66, 104],
  gold: [201, 162, 74],
  goldLight: [241, 230, 204],
  up: [18, 128, 90],
  upBg: [232, 245, 239],
  down: [192, 58, 53],
  downBg: [252, 236, 234],
  text: [23, 32, 51],
  muted: [107, 116, 135],
  line: [229, 232, 239],
  bg: [246, 247, 250],
  white: [255, 255, 255],
}

const M = 14 // margen
const pdfText = (s) =>
  String(s ?? '')
    .replace(/[−–—]/g, '-')
    .replace(/[   ]/g, ' ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')

/* ---------- Periodos ---------- */
export function buildPeriod({ tipo, mes, anio, desde, hasta }, movements = []) {
  if (tipo === 'mes') {
    const [y, m] = mes.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    return { desde: `${mes}-01`, hasta: `${mes}-${String(last).padStart(2, '0')}`, label: monthLabel(mes) }
  }
  if (tipo === 'anio') return { desde: `${anio}-01-01`, hasta: `${anio}-12-31`, label: `Año ${anio}` }
  if (tipo === 'rango') return { desde, hasta, label: `Del ${dateLabel(desde)} al ${dateLabel(hasta)}` }
  const fechas = movements.map((m) => m.fecha).filter(Boolean).sort()
  return { desde: fechas[0] || todayISO(), hasta: todayISO(), label: 'Todo el historial' }
}

const inPeriod = (p) => (m) => m.fecha >= p.desde && m.fecha <= p.hasta

function monthsBetween(desde, hasta, max = 12) {
  const out = []
  let [y, m] = desde.slice(0, 7).split('-').map(Number)
  const [y2, m2] = hasta.slice(0, 7).split('-').map(Number)
  while (y < y2 || (y === y2 && m <= m2)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out.slice(-max)
}

/* ---------- Bloques de diseño ---------- */
class Report {
  constructor(data, title, period) {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4' })
    this.data = data
    this.cur = data.settings.moneda
    this.title = title
    this.period = period
    this.W = this.doc.internal.pageSize.getWidth()
    this.H = this.doc.internal.pageSize.getHeight()
    this.y = 0
    this.header()
  }

  money(v) {
    return pdfText(moneyRaw(v, this.cur))
  }

  header() {
    const { doc, W } = this
    doc.setFillColor(...C.navy)
    doc.rect(0, 0, W, 38, 'F')
    // detalle decorativo
    doc.setFillColor(...C.navy2)
    doc.circle(W - 12, -6, 30, 'F')
    doc.setFillColor(...C.gold)
    doc.rect(0, 38, W, 1.6, 'F')

    // "Danilo" con efecto 3D (capas desplazadas)
    doc.setFont('times', 'bold')
    doc.setFontSize(30)
    const layers = [
      [1.4, [120, 92, 34]],
      [1.05, [156, 122, 47]],
      [0.7, [180, 141, 57]],
      [0.35, [201, 162, 74]],
    ]
    for (const [o, col] of layers) {
      doc.setTextColor(...col)
      doc.text('Danilo', M + o, 21 + o)
    }
    doc.setTextColor(...C.white)
    doc.text('Danilo', M, 21)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.gold)
    doc.text(pdfText(this.data.settings.empresa.toUpperCase()), M, 29, { charSpace: 0.6 })

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(...C.white)
    doc.text(pdfText(this.title), W - M, 17, { align: 'right' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(220, 226, 236)
    doc.text(pdfText(this.period.label), W - M, 24, { align: 'right' })
    doc.setFontSize(7.5)
    doc.setTextColor(170, 180, 198)
    doc.text(pdfText(`Emitido el ${dateLabel(todayISO())}`), W - M, 30, { align: 'right' })
    this.y = 48
  }

  ensure(h) {
    if (this.y + h > this.H - 18) {
      this.doc.addPage()
      this.y = 18
    }
  }

  section(title, subtitle) {
    this.ensure(18)
    const { doc } = this
    doc.setFillColor(...C.gold)
    doc.rect(M, this.y - 3.6, 1.4, 5.2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...C.navy)
    doc.text(pdfText(title), M + 4, this.y + 0.4)
    if (subtitle) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(...C.muted)
      doc.text(pdfText(subtitle), this.W - M, this.y + 0.4, { align: 'right' })
    }
    this.y += 6
  }

  /** Fila de tarjetas de indicadores. items: [{label, value, tone: 'up'|'down'|'navy'|'gold', hint}] */
  kpis(items) {
    const { doc } = this
    const gap = 4
    const h = 24
    const w = (this.W - M * 2 - gap * (items.length - 1)) / items.length
    this.ensure(h + 6)
    items.forEach((it, i) => {
      const x = M + i * (w + gap)
      const y = this.y
      const dark = it.tone === 'navy'
      const accent = { up: C.up, down: C.down, gold: C.gold, navy: C.gold }[it.tone] || C.navy2
      const bg = dark ? C.navy : { up: C.upBg, down: C.downBg, gold: C.goldLight }[it.tone] || C.bg
      doc.setFillColor(...bg)
      doc.roundedRect(x, y, w, h, 2.5, 2.5, 'F')
      doc.setFillColor(...accent)
      doc.roundedRect(x, y, 1.6, h, 0.8, 0.8, 'F')
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...(dark ? [210, 190, 140] : C.muted))
      doc.text(pdfText(it.label.toUpperCase()), x + 5, y + 7, { charSpace: 0.2 })
      doc.setFont('helvetica', 'bold')
      let size = 14
      doc.setFontSize(size)
      while (doc.getTextWidth(pdfText(it.value)) > w - 8 && size > 8) doc.setFontSize(--size)
      doc.setTextColor(...(dark ? C.white : it.tone === 'up' ? C.up : it.tone === 'down' ? C.down : C.navy))
      doc.text(pdfText(it.value), x + 5, y + 15.5)
      if (it.hint) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.setTextColor(...(dark ? [170, 180, 198] : C.muted))
        doc.text(pdfText(it.hint), x + 5, y + 20.5)
      }
    })
    this.y += h + 7
  }

  /** Gráfico de barras ingresos vs gastos por mes */
  barChart(series) {
    const { doc } = this
    const h = 62
    this.ensure(h + 8)
    const x0 = M
    const y0 = this.y
    const w = this.W - M * 2
    doc.setFillColor(...C.bg)
    doc.roundedRect(x0, y0, w, h, 2.5, 2.5, 'F')

    const top = y0 + 8
    const bottom = y0 + h - 12
    const left = x0 + 24
    const right = x0 + w - 6
    const max = Math.max(1, ...series.flatMap((s) => [s.ingresos, s.gastos]))

    doc.setFontSize(6.5)
    doc.setFont('helvetica', 'normal')
    for (let i = 0; i <= 4; i++) {
      const yy = bottom - ((bottom - top) * i) / 4
      doc.setDrawColor(...C.line)
      doc.setLineWidth(0.2)
      doc.line(left, yy, right, yy)
      doc.setTextColor(...C.muted)
      doc.text(pdfText(moneyRaw((max * i) / 4, this.cur, true)), left - 2, yy + 1, { align: 'right' })
    }
    const group = (right - left) / series.length
    const bw = Math.min(7, group / 3)
    series.forEach((s, i) => {
      const cx = left + group * i + group / 2
      const hi = ((bottom - top) * s.ingresos) / max
      const hg = ((bottom - top) * s.gastos) / max
      doc.setFillColor(...C.navy)
      if (hi > 0) doc.rect(cx - bw - 0.6, bottom - hi, bw, hi, 'F')
      doc.setFillColor(...C.gold)
      if (hg > 0) doc.rect(cx + 0.6, bottom - hg, bw, hg, 'F')
      doc.setTextColor(...C.muted)
      doc.setFontSize(7)
      const yy = s.key.slice(2, 4)
      doc.text(pdfText(`${monthLabel(s.key, true)} ${series.length > 6 ? '' : yy}`.trim()), cx, bottom + 4.5, {
        align: 'center',
      })
    })
    // leyenda
    const ly = y0 + h - 3.5
    doc.setFillColor(...C.navy)
    doc.rect(x0 + w / 2 - 30, ly - 2.4, 3, 3, 'F')
    doc.setFillColor(...C.gold)
    doc.rect(x0 + w / 2 + 6, ly - 2.4, 3, 3, 'F')
    doc.setTextColor(...C.text)
    doc.setFontSize(7.5)
    doc.text('Ingresos', x0 + w / 2 - 25.5, ly)
    doc.text('Gastos', x0 + w / 2 + 10.5, ly)
    this.y += h + 8
  }

  /** Tabla con estilo. moneyCols: índices de columnas de dinero; toneCol: fn(row,colIndex)->'up'|'down' */
  table({ head, body, foot, moneyCols = [], tone, columnStyles = {}, emptyText = 'Sin registros en este periodo.' }) {
    if (!body.length) {
      this.ensure(14)
      const { doc } = this
      doc.setFillColor(...C.bg)
      doc.roundedRect(M, this.y, this.W - M * 2, 11, 2, 2, 'F')
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(8.5)
      doc.setTextColor(...C.muted)
      doc.text(pdfText(emptyText), this.W / 2, this.y + 7, { align: 'center' })
      this.y += 17
      return
    }
    const cs = { ...columnStyles }
    moneyCols.forEach((i) => (cs[i] = { halign: 'right', ...(cs[i] || {}) }))
    autoTable(this.doc, {
      startY: this.y,
      margin: { left: M, right: M, top: 18, bottom: 18 },
      head: [head.map(pdfText)],
      body: body.map((r) => r.map((c) => (typeof c === 'object' && c !== null ? { ...c, content: pdfText(c.content) } : pdfText(c)))),
      foot: foot ? [foot.map((c) => (typeof c === 'object' && c !== null ? { ...c, content: pdfText(c.content) } : pdfText(c)))] : undefined,
      showFoot: 'lastPage',
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: { top: 2.6, bottom: 2.6, left: 3, right: 3 }, textColor: C.text, lineColor: C.line },
      headStyles: { fillColor: C.navy, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: C.goldLight, textColor: C.navy, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: C.bg },
      bodyStyles: { lineWidth: { bottom: 0.15 }, lineColor: C.line },
      columnStyles: cs,
      didParseCell: (d) => {
        if (d.section === 'head' && moneyCols.includes(d.column.index)) d.cell.styles.halign = 'right'
        if (d.section === 'foot' && moneyCols.includes(d.column.index)) d.cell.styles.halign = 'right'
        if (d.section === 'body' && tone) {
          const t = tone(d.row.index, d.column.index)
          if (t === 'up') d.cell.styles.textColor = C.up
          if (t === 'down') d.cell.styles.textColor = C.down
          if (t) d.cell.styles.fontStyle = 'bold'
        }
      },
    })
    this.y = this.doc.lastAutoTable.finalY + 9
  }

  note(text) {
    this.ensure(10)
    const { doc } = this
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    const lines = doc.splitTextToSize(pdfText(text), this.W - M * 2)
    doc.text(lines, M, this.y)
    this.y += lines.length * 4 + 4
  }

  finish(filename) {
    const { doc, W, H } = this
    const n = doc.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      doc.setPage(i)
      doc.setDrawColor(...C.gold)
      doc.setLineWidth(0.4)
      doc.line(M, H - 12, W - M, H - 12)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(...C.muted)
      doc.text(pdfText(`${this.data.settings.empresa} · ${this.title} · ${this.period.label}`), M, H - 7.5)
      doc.text(`Página ${i} de ${n}`, W - M, H - 7.5, { align: 'right' })
    }
    return { doc, filename }
  }
}

/* ---------- Utilidades de datos ---------- */
const projName = (data, id) => data.projects.find((p) => p.id === id)?.nombre || 'General'

function byCategory(list) {
  const map = {}
  list.forEach((m) => (map[m.categoria || 'Sin categoría'] = (map[m.categoria || 'Sin categoría'] || 0) + Number(m.monto)))
  return Object.entries(map).sort((a, b) => b[1] - a[1])
}

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/* =========================================================
   1. Reporte financiero general
   ========================================================= */
function reporteGeneral(data, period) {
  const r = new Report(data, 'Reporte financiero general', period)
  const movs = data.movements.filter(inPeriod(period))
  const t = totals(movs)
  const margen = t.ingresos > 0 ? (t.balance / t.ingresos) * 100 : 0

  r.section('Resultado del periodo')
  r.kpis([
    { label: 'Ingresos (ganancias)', value: r.money(t.ingresos), tone: 'up', hint: `${movs.filter((m) => m.tipo === 'ingreso').length} movimientos` },
    { label: 'Gastos (pérdidas)', value: r.money(t.gastos), tone: 'down', hint: `${movs.filter((m) => m.tipo === 'gasto').length} movimientos` },
    {
      label: t.balance >= 0 ? 'Ganancia neta' : 'Pérdida neta',
      value: r.money(t.balance),
      tone: 'navy',
      hint: t.ingresos > 0 ? `Margen ${margen.toFixed(1)}%` : '',
    },
  ])

  const valorObras = data.projects.reduce((s, p) => s + (Number(p.valor) || 0), 0)
  const cobradoTotal = totals(data.movements.filter((m) => m.projectId)).ingresos
  r.section('Panorama del negocio', 'Situación actual')
  r.kpis([
    { label: 'Total en construcciones', value: r.money(valorObras), tone: 'gold', hint: `${data.projects.length} obras` },
    { label: 'Por cobrar', value: r.money(Math.max(0, valorObras - cobradoTotal)), hint: 'Valor de obras - cobrado' },
    { label: 'Nómina mensual', value: r.money(payroll(data.workers)), hint: `${data.workers.filter((w) => w.activo !== false).length} trabajadores activos` },
  ])

  let months = monthsBetween(period.desde, period.hasta)
  if (months.length < 3) months = monthsBetween(shiftMonth(period.hasta, -5), period.hasta)
  const series = months.map((key) => ({ key, ...totals(data.movements.filter((m) => m.fecha?.startsWith(key))) }))
  r.section('Ingresos vs. gastos por mes')
  r.barChart(series)

  // Tabla mensual solo con los meses del periodo que tienen movimientos
  const mesesTabla = monthsBetween(period.desde, period.hasta, 120)
    .map((key) => ({ key, ...totals(movs.filter((m) => m.fecha?.startsWith(key))) }))
    .filter((s) => s.ingresos || s.gastos)
  r.section('Detalle mensual')
  r.table({
    head: ['Mes', 'Ingresos', 'Gastos', 'Resultado'],
    body: mesesTabla.map((s) => [monthLabel(s.key), r.money(s.ingresos), r.money(s.gastos), r.money(s.balance)]),
    foot: mesesTabla.length ? ['Total', r.money(t.ingresos), r.money(t.gastos), r.money(t.balance)] : undefined,
    moneyCols: [1, 2, 3],
    tone: (row, col) =>
      col === 1 ? 'up' : col === 2 ? 'down' : col === 3 ? (mesesTabla[row].balance >= 0 ? 'up' : 'down') : null,
  })

  const obras = data.projects.map((p) => ({ p, s: projectStats(p, movs) }))
  r.section('Resultado por construcción', 'Movimientos del periodo')
  r.table({
    head: ['Construcción', 'Estado', 'Valor obra', 'Ingresos', 'Gastos', 'Resultado'],
    body: obras.map(({ p, s }) => [p.nombre, p.estado, r.money(s.valor), r.money(s.ingresos), r.money(s.gastos), r.money(s.balance)]),
    moneyCols: [2, 3, 4, 5],
    tone: (row, col) => (col === 3 ? 'up' : col === 4 ? 'down' : col === 5 ? (obras[row].s.balance >= 0 ? 'up' : 'down') : null),
    emptyText: 'No hay construcciones registradas.',
  })

  const gastosCat = byCategory(movs.filter((m) => m.tipo === 'gasto'))
  r.section('Gastos por categoría')
  r.table({
    head: ['Categoría', 'Monto', '% del gasto'],
    body: gastosCat.map(([c, v]) => [c, r.money(v), `${((v / (t.gastos || 1)) * 100).toFixed(1)}%`]),
    foot: gastosCat.length ? ['Total', r.money(t.gastos), '100%'] : undefined,
    moneyCols: [1, 2],
    tone: (row, col) => (col === 1 ? 'down' : null),
  })

  const ingresosCat = byCategory(movs.filter((m) => m.tipo === 'ingreso'))
  r.section('Ingresos por categoría')
  r.table({
    head: ['Categoría', 'Monto', '% del ingreso'],
    body: ingresosCat.map(([c, v]) => [c, r.money(v), `${((v / (t.ingresos || 1)) * 100).toFixed(1)}%`]),
    foot: ingresosCat.length ? ['Total', r.money(t.ingresos), '100%'] : undefined,
    moneyCols: [1, 2],
    tone: (row, col) => (col === 1 ? 'up' : null),
  })

  return r.finish(`reporte-general-${slug(period.label)}.pdf`)
}

/* =========================================================
   2. Ganancias y pérdidas (movimientos detallados)
   ========================================================= */
function reporteMovimientos(data, period, { projectId } = {}) {
  const obra = projectId ? projName(data, projectId) : ''
  const r = new Report(data, obra ? `Ganancias y pérdidas · ${obra}` : 'Estado de ganancias y pérdidas', period)
  const movs = data.movements
    .filter(inPeriod(period))
    .filter((m) => !projectId || m.projectId === projectId)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  const t = totals(movs)

  r.section('Resumen')
  r.kpis([
    { label: 'Ingresos', value: r.money(t.ingresos), tone: 'up' },
    { label: 'Gastos', value: r.money(t.gastos), tone: 'down' },
    { label: t.balance >= 0 ? 'Ganancia neta' : 'Pérdida neta', value: r.money(t.balance), tone: 'navy' },
  ])

  r.section('Movimientos', `${movs.length} registros`)
  r.table({
    head: ['Fecha', 'Concepto', 'Categoría', 'Construcción', 'Ingreso', 'Gasto'],
    body: movs.map((m) => [
      dateLabel(m.fecha),
      m.concepto,
      m.categoria,
      projName(data, m.projectId),
      m.tipo === 'ingreso' ? r.money(m.monto) : '',
      m.tipo === 'gasto' ? r.money(m.monto) : '',
    ]),
    foot: ['', 'Totales', '', '', r.money(t.ingresos), r.money(t.gastos)],
    moneyCols: [4, 5],
    columnStyles: { 0: { cellWidth: 25 }, 1: { cellWidth: 'auto' } },
    tone: (row, col) => (col === 4 ? 'up' : col === 5 ? 'down' : null),
  })

  r.ensure(16)
  const { doc } = r
  const pos = t.balance >= 0
  doc.setFillColor(...(pos ? C.upBg : C.downBg))
  doc.roundedRect(M, r.y, r.W - M * 2, 13, 2, 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...(pos ? C.up : C.down))
  doc.text(pos ? 'RESULTADO: GANANCIA' : 'RESULTADO: PÉRDIDA', M + 5, r.y + 8.4)
  doc.text(r.money(t.balance), r.W - M - 5, r.y + 8.4, { align: 'right' })
  r.y += 20

  return r.finish(`ganancias-y-perdidas-${slug(obra || 'general')}-${slug(period.label)}.pdf`)
}

/* =========================================================
   3. Trabajadores y nómina
   ========================================================= */
function reporteTrabajadores(data, period) {
  const r = new Report(data, 'Reporte de trabajadores y nómina', period)
  const activos = data.workers.filter((w) => w.activo !== false)
  const nomina = payroll(data.workers)
  const pagos = data.movements.filter(inPeriod(period)).filter((m) => m.categoria === 'Nómina')
  const pagado = sum(pagos, 'monto')

  r.section('Resumen de personal')
  r.kpis([
    { label: 'Trabajadores activos', value: String(activos.length), tone: 'gold', hint: `${data.workers.length} registrados` },
    { label: 'Nómina mensual', value: r.money(nomina), tone: 'navy', hint: `Anual: ${r.money(nomina * 12)}` },
    { label: 'Pagado en el periodo', value: r.money(pagado), tone: 'down', hint: `${pagos.length} pagos` },
  ])

  const lista = [...data.workers].sort((a, b) => (b.activo !== false) - (a.activo !== false) || a.nombre.localeCompare(b.nombre))
  r.section('Listado de trabajadores')
  r.table({
    head: ['Nombre', 'Cargo', 'Construcción', 'Ingreso', 'Estado', 'Pago mensual'],
    body: lista.map((w) => [
      w.nombre,
      w.cargo || '-',
      w.projectId ? projName(data, w.projectId) : '-',
      dateLabel(w.fechaIngreso),
      w.activo === false ? 'Inactivo' : 'Activo',
      r.money(w.salario),
    ]),
    foot: ['Total nómina mensual (activos)', '', '', '', '', r.money(nomina)],
    moneyCols: [5],
    tone: (row, col) => (col === 4 ? (lista[row].activo === false ? 'down' : 'up') : null),
    emptyText: 'No hay trabajadores registrados.',
  })

  // Nómina por construcción
  const porObra = {}
  activos.forEach((w) => {
    const k = w.projectId ? projName(data, w.projectId) : 'Sin asignar'
    porObra[k] = porObra[k] || { n: 0, total: 0 }
    porObra[k].n++
    porObra[k].total += Number(w.salario) || 0
  })
  const filas = Object.entries(porObra).sort((a, b) => b[1].total - a[1].total)
  r.section('Costo de personal por construcción')
  r.table({
    head: ['Construcción', 'Trabajadores', 'Nómina mensual', '% del total'],
    body: filas.map(([k, v]) => [k, String(v.n), r.money(v.total), `${((v.total / (nomina || 1)) * 100).toFixed(1)}%`]),
    moneyCols: [2, 3],
    columnStyles: { 1: { halign: 'center' } },
  })

  r.section('Pagos de nómina del periodo')
  r.table({
    head: ['Fecha', 'Concepto', 'Mes de nómina', 'Monto'],
    body: pagos
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((m) => [dateLabel(m.fecha), m.concepto, m.nominaMes ? monthLabel(m.nominaMes) : '-', r.money(m.monto)]),
    foot: pagos.length ? ['', 'Total pagado', '', r.money(pagado)] : undefined,
    moneyCols: [3],
    tone: (row, col) => (col === 3 ? 'down' : null),
    emptyText: 'No se registraron pagos de nómina en este periodo.',
  })

  return r.finish(`trabajadores-nomina-${slug(period.label)}.pdf`)
}

/* =========================================================
   4. Construcciones
   ========================================================= */
function reporteObras(data, period, { detalle = true } = {}) {
  const r = new Report(data, 'Reporte de construcciones', period)
  const movsP = data.movements.filter(inPeriod(period))
  const all = data.projects.map((p) => ({ p, s: projectStats(p, data.movements), sp: projectStats(p, movsP) }))
  const valor = sum(all.map((x) => x.s), 'valor')
  const cobrado = sum(all.map((x) => x.s), 'ingresos')
  const gastado = sum(all.map((x) => x.s), 'gastos')

  r.section('Total del dinero en construcciones', 'Acumulado histórico')
  r.kpis([
    { label: 'Valor total de obras', value: r.money(valor), tone: 'navy', hint: `${data.projects.length} construcciones` },
    { label: 'Cobrado', value: r.money(cobrado), tone: 'up', hint: valor ? `${((cobrado / valor) * 100).toFixed(0)}% del valor` : '' },
    { label: 'Gastado', value: r.money(gastado), tone: 'down' },
    { label: 'Por cobrar', value: r.money(Math.max(0, valor - cobrado)), tone: 'gold' },
  ])

  r.section('Resumen por construcción', 'Acumulado histórico')
  r.table({
    head: ['Construcción', 'Estado', 'Valor', 'Cobrado', 'Gastado', 'Resultado', '% cobrado'],
    body: all.map(({ p, s }) => [
      p.nombre,
      p.estado,
      r.money(s.valor),
      r.money(s.ingresos),
      r.money(s.gastos),
      r.money(s.balance),
      `${s.avance.toFixed(0)}%`,
    ]),
    foot: all.length
      ? ['Total', '', r.money(valor), r.money(cobrado), r.money(gastado), r.money(cobrado - gastado), valor ? `${((cobrado / valor) * 100).toFixed(0)}%` : '']
      : undefined,
    moneyCols: [2, 3, 4, 5, 6],
    tone: (row, col) => (col === 3 ? 'up' : col === 4 ? 'down' : col === 5 ? (all[row].s.balance >= 0 ? 'up' : 'down') : null),
    emptyText: 'No hay construcciones registradas.',
  })

  if (detalle) {
    for (const { p, sp } of all) {
      const ms = movsP.filter((m) => m.projectId === p.id).sort((a, b) => a.fecha.localeCompare(b.fecha))
      r.ensure(60)
      r.section(p.nombre, [p.estado, p.cliente, p.ubicacion].filter(Boolean).join(' · '))
      r.kpis([
        { label: 'Valor de la obra', value: r.money(p.valor), tone: 'gold', hint: p.fechaInicio ? `Inicio ${dateLabel(p.fechaInicio)}` : '' },
        { label: 'Ingresos (periodo)', value: r.money(sp.ingresos), tone: 'up' },
        { label: 'Gastos (periodo)', value: r.money(sp.gastos), tone: 'down' },
        { label: sp.balance >= 0 ? 'Ganancia (periodo)' : 'Pérdida (periodo)', value: r.money(sp.balance), tone: 'navy' },
      ])
      r.table({
        head: ['Fecha', 'Concepto', 'Categoría', 'Ingreso', 'Gasto'],
        body: ms.map((m) => [
          dateLabel(m.fecha),
          m.concepto,
          m.categoria,
          m.tipo === 'ingreso' ? r.money(m.monto) : '',
          m.tipo === 'gasto' ? r.money(m.monto) : '',
        ]),
        moneyCols: [3, 4],
        columnStyles: { 0: { cellWidth: 25 } },
        tone: (row, col) => (col === 3 ? 'up' : col === 4 ? 'down' : null),
        emptyText: 'Sin movimientos de esta obra en el periodo.',
      })
    }
  }

  return r.finish(`construcciones-${slug(period.label)}.pdf`)
}

/* ---------- helpers ---------- */
function sum(list, k) {
  return list.reduce((s, x) => s + (Number(x[k]) || 0), 0)
}

function shiftMonth(iso, delta) {
  const [y, m] = iso.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export const BUILDERS = {
  general: reporteGeneral,
  movimientos: reporteMovimientos,
  trabajadores: reporteTrabajadores,
  obras: reporteObras,
}
