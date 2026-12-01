/**
 * Reglas puras de comprobantes contables (ventas, compras y tesorería).
 * Réplica del backend (`contabilidad-identity-document.util`, `contabilidad-settlement.util`)
 * para validar y previsualizar en el formulario antes de enviar; el backend sigue mandando.
 */

// ── Montos ──────────────────────────────────────────────────────────────────

/** Redondeo a 2 decimales al final (regla común de montos). */
export function roundAmount(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Lee un importe escrito por el usuario («1,234.50», «1234,5», 12) → número o NaN. */
export function parseAmount(value: unknown): number {
  if (typeof value === 'number') return value
  if (value === null || value === undefined) return Number.NaN
  const raw = String(value).trim().replace(/\s/g, '')
  if (!raw) return Number.NaN
  // «1.234,50» (coma decimal) o «1,234.50» (coma de miles)
  const normalized =
    raw.includes(',') && raw.includes('.')
      ? raw.lastIndexOf(',') > raw.lastIndexOf('.')
        ? raw.replace(/\./g, '').replace(',', '.')
        : raw.replace(/,/g, '')
      : raw.replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : Number.NaN
}

export function convertToPen(foreignAmount: number, exchangeRate: number): number {
  return roundAmount(foreignAmount * exchangeRate)
}

// ── Documento de identidad (tabla 2) ───────────────────────────────────────

export const IDENTITY_DOC_TYPE = {
  OTHER: '0',
  DNI: '1',
  CE: '4',
  RUC: '6',
  PASSPORT: '7',
} as const

export const IDENTITY_DOC_TYPE_LABELS: Record<string, string> = {
  '0': 'Otros / sin documento',
  '1': 'DNI',
  '4': 'Carné de extranjería',
  '6': 'RUC',
  '7': 'Pasaporte',
}

/** Etiqueta corta para tablas y tarjetas. */
export const IDENTITY_DOC_TYPE_SHORT: Record<string, string> = {
  '0': 'Doc.',
  '1': 'DNI',
  '4': 'CE',
  '6': 'RUC',
  '7': 'Pasaporte',
}

export const IDENTITY_DOC_TYPE_OPTIONS = ['6', '1', '4', '7', '0'].map((value) => ({
  value,
  label: IDENTITY_DOC_TYPE_LABELS[value]!,
}))

const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const
const RUC_PREFIXES = ['10', '15', '16', '17', '20']

/** Dígito verificador del RUC (módulo 11) sobre los 10 primeros dígitos. */
export function rucCheckDigit(firstTen: string): number {
  let sum = 0
  for (let i = 0; i < 10; i++) sum += Number(firstTen[i]) * RUC_WEIGHTS[i]!
  const digit = 11 - (sum % 11)
  if (digit === 10) return 0
  if (digit === 11) return 1
  return digit
}

/** RUC válido: 11 dígitos, prefijo 10/15/16/17/20 y dígito verificador correcto. */
export function isValidRuc(value: string): boolean {
  const ruc = value.trim()
  if (!/^\d{11}$/.test(ruc)) return false
  if (!RUC_PREFIXES.includes(ruc.slice(0, 2))) return false
  return rucCheckDigit(ruc.slice(0, 10)) === Number(ruc[10])
}

/** Error (en español) del número según su tipo de documento, o null si es válido. */
export function identityDocumentViolation(docType: string, documentNumber: string): string | null {
  const value = documentNumber.trim()
  if (!(docType in IDENTITY_DOC_TYPE_LABELS)) return 'Seleccione el tipo de documento.'
  if (!value) return 'Ingrese el número de documento.'
  switch (docType) {
    case IDENTITY_DOC_TYPE.RUC:
      if (!/^\d{11}$/.test(value)) return 'El RUC debe tener 11 dígitos.'
      if (!isValidRuc(value)) return 'El RUC no es válido (dígito verificador incorrecto).'
      return null
    case IDENTITY_DOC_TYPE.DNI:
      return /^\d{8}$/.test(value) ? null : 'El DNI debe tener 8 dígitos.'
    case IDENTITY_DOC_TYPE.CE:
      return /^[A-Za-z0-9]{8,12}$/.test(value)
        ? null
        : 'El carné de extranjería tiene entre 8 y 12 letras o números.'
    case IDENTITY_DOC_TYPE.PASSPORT:
      return /^[A-Za-z0-9]{5,12}$/.test(value)
        ? null
        : 'El pasaporte tiene entre 5 y 12 letras o números.'
    default:
      return /^[A-Za-z0-9-]{1,15}$/.test(value) ? null : 'Hasta 15 letras, números o guiones.'
  }
}

/** Largo máximo del número según el tipo (para `maxlength`). */
export function identityDocumentMaxLength(docType: string): number {
  if (docType === IDENTITY_DOC_TYPE.RUC) return 11
  if (docType === IDENTITY_DOC_TYPE.DNI) return 8
  if (docType === IDENTITY_DOC_TYPE.OTHER) return 15
  return 12
}

/** Deduce el tipo por la forma del número: 11 dígitos → RUC, 8 → DNI. */
export function inferIdentityDocType(documentNumber: string): string {
  const value = documentNumber.trim()
  if (/^\d{11}$/.test(value)) return IDENTITY_DOC_TYPE.RUC
  if (/^\d{8}$/.test(value)) return IDENTITY_DOC_TYPE.DNI
  return IDENTITY_DOC_TYPE.OTHER
}

// ── Comprobantes (tabla 10) ─────────────────────────────────────────────────

export const DOCUMENT_TYPE = {
  FACTURA: 'FACTURA',
  BOLETA: 'BOLETA',
  RECIBO_HONORARIOS: 'RECIBO_HONORARIOS',
  TICKET: 'TICKET',
  SERVICIOS_PUBLICOS: 'SERVICIOS_PUBLICOS',
  NOTA_CREDITO: 'NOTA_CREDITO',
  NOTA_DEBITO: 'NOTA_DEBITO',
  OTRO: 'OTRO',
} as const

/** Código SUNAT (tabla 10) de cada tipo. */
export const DOCUMENT_TYPE_SUNAT_CODE: Record<string, string> = {
  FACTURA: '01',
  RECIBO_HONORARIOS: '02',
  BOLETA: '03',
  NOTA_CREDITO: '07',
  NOTA_DEBITO: '08',
  TICKET: '12',
  SERVICIOS_PUBLICOS: '14',
  OTRO: '00',
}

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  FACTURA: 'Factura',
  BOLETA: 'Boleta de venta',
  RECIBO_HONORARIOS: 'Recibo por honorarios',
  TICKET: 'Ticket',
  SERVICIOS_PUBLICOS: 'Recibo de servicios públicos',
  NOTA_CREDITO: 'Nota de crédito',
  NOTA_DEBITO: 'Nota de débito',
  OTRO: 'Otro',
}

/** «01 · Factura». */
export function documentTypeLabel(type: string, labels: Record<string, string> = DOCUMENT_TYPE_LABELS): string {
  const label = labels[type] ?? DOCUMENT_TYPE_LABELS[type] ?? type
  const code = DOCUMENT_TYPE_SUNAT_CODE[type]
  return code ? `${code} · ${label}` : label
}

export const SALES_INVOICE_DOCUMENT_TYPES = ['FACTURA', 'BOLETA', 'TICKET', 'OTRO'] as const
export const PURCHASE_INVOICE_DOCUMENT_TYPES = [
  'FACTURA',
  'BOLETA',
  'RECIBO_HONORARIOS',
  'TICKET',
  'SERVICIOS_PUBLICOS',
  'OTRO',
] as const

/** Comprobantes de compra que no dan derecho a crédito fiscal (el IGV va al costo). */
export function purchaseHasIgvCredit(documentType: string): boolean {
  return documentType === DOCUMENT_TYPE.FACTURA || documentType === DOCUMENT_TYPE.SERVICIOS_PUBLICOS || documentType === DOCUMENT_TYPE.OTRO
}

/** Clave de la serie configurada para la numeración automática (null = serie y número manuales). */
export function salesSeriesKeyFor(documentType: string, referencedDocumentType?: string | null): string | null {
  const onReceipt = referencedDocumentType === DOCUMENT_TYPE.BOLETA
  switch (documentType) {
    case DOCUMENT_TYPE.FACTURA:
      return 'SALES_INVOICE'
    case DOCUMENT_TYPE.BOLETA:
      return 'SALES_RECEIPT'
    case DOCUMENT_TYPE.NOTA_CREDITO:
      return onReceipt ? 'SALES_RECEIPT_CREDIT_NOTE' : 'SALES_CREDIT_NOTE'
    case DOCUMENT_TYPE.NOTA_DEBITO:
      return onReceipt ? 'SALES_RECEIPT_DEBIT_NOTE' : 'SALES_DEBIT_NOTE'
    default:
      return null
  }
}

/** Serie de un número completo «F001-00000012» → «F001». */
export function seriesOf(fullNumber: string | null | undefined): string {
  return (fullNumber ?? '').split('-')[0]?.trim() ?? ''
}

/** Boletas desde este total (S/) deben identificar al cliente. */
export const BOLETA_IDENTIFICATION_THRESHOLD_PEN = 700

/**
 * Cliente según el comprobante de venta: la factura exige RUC; la boleta acepta
 * cualquier documento o «Clientes varios» (sin cliente) por debajo de S/ 700.
 */
export function salesCustomerViolation(input: {
  documentType: string
  /** null = sin cliente («Clientes varios»). */
  customerDocType: string | null
  totalPen: number
}): string | null {
  if (input.documentType === DOCUMENT_TYPE.FACTURA) {
    if (!input.customerDocType) return 'Seleccione el cliente: la factura se emite a un cliente con RUC.'
    return input.customerDocType === IDENTITY_DOC_TYPE.RUC
      ? null
      : 'La factura solo se emite a clientes con RUC. Para DNI u otros documentos emita una boleta.'
  }
  if (input.documentType === DOCUMENT_TYPE.BOLETA) {
    const anonymous = !input.customerDocType || input.customerDocType === IDENTITY_DOC_TYPE.OTHER
    if (anonymous && input.totalPen >= BOLETA_IDENTIFICATION_THRESHOLD_PEN) {
      return `Las boletas desde S/ ${BOLETA_IDENTIFICATION_THRESHOLD_PEN.toFixed(2)} deben identificar al cliente (DNI, RUC, carné o pasaporte).`
    }
    return null
  }
  return input.customerDocType ? null : 'Seleccione el cliente.'
}

// ── Impuestos (Ley 32387: IGV + IPM) ────────────────────────────────────────

export interface DocumentTaxRate {
  igvPercent: number
  ipmPercent: number
}

export interface DocumentTotals {
  /** Importes en la moneda del comprobante. */
  base: number
  tax: number
  igvPart: number
  ipmPart: number
  total: number
  ratePercent: number
  /** Importes en soles (iguales a los anteriores si la moneda es PEN). */
  basePen: number
  taxPen: number
  totalPen: number
}

/** Separa el tributo (IGV + IPM) en su parte IGV y su parte IPM. */
export function splitIgvIpm(tax: number, rate: DocumentTaxRate): { igv: number; ipm: number } {
  const totalPercent = rate.igvPercent + rate.ipmPercent
  if (totalPercent <= 0) return { igv: 0, ipm: 0 }
  const ipm = roundAmount((tax * rate.ipmPercent) / totalPercent)
  return { igv: roundAmount(tax - ipm), ipm }
}

/**
 * Totales de un comprobante (misma fórmula del backend): en moneda extranjera se
 * calculan en la moneda original y el total en soles es total × TC. No gravada → 0.
 */
export function computeDocumentTotals(input: {
  base: number
  taxable: boolean
  rate: DocumentTaxRate
  igvOverride?: number | null
  exchangeRate?: number | null
}): DocumentTotals {
  const ratePercent = input.taxable ? input.rate.igvPercent + input.rate.ipmPercent : 0
  const base = roundAmount(Number.isFinite(input.base) ? input.base : 0)
  const tax = !input.taxable
    ? 0
    : input.igvOverride != null && Number.isFinite(input.igvOverride)
      ? roundAmount(input.igvOverride)
      : roundAmount((base * ratePercent) / 100)
  const total = roundAmount(base + tax)
  const split = input.taxable ? splitIgvIpm(tax, input.rate) : { igv: 0, ipm: 0 }
  const fx = input.exchangeRate && input.exchangeRate > 0 ? input.exchangeRate : null
  const totalPen = fx ? convertToPen(total, fx) : total
  const basePen = fx ? convertToPen(base, fx) : base
  return {
    base,
    tax,
    igvPart: split.igv,
    ipmPart: split.ipm,
    total,
    ratePercent,
    basePen,
    taxPen: roundAmount(totalPen - basePen),
    totalPen,
  }
}

function formatPercent(n: number): string {
  return `${Number(n.toFixed(2))}%`
}

/** «IGV 15.5% + IPM 2.5% = 18%». */
export function taxRateLabel(rate: DocumentTaxRate): string {
  const total = rate.igvPercent + rate.ipmPercent
  if (rate.ipmPercent <= 0) return `IGV ${formatPercent(rate.igvPercent)}`
  return `IGV ${formatPercent(rate.igvPercent)} + IPM ${formatPercent(rate.ipmPercent)} = ${formatPercent(total)}`
}

/** Detracción (RS 183-2004): aplica desde S/ 700 de total con IGV. */
export const DETRACCION_THRESHOLD_PEN = 700

export function detraccionApplies(totalPen: number): boolean {
  return roundAmount(totalPen) > DETRACCION_THRESHOLD_PEN
}

/** Retención de renta de 4ta categoría (recibos por honorarios). */
export const RENTA_4TA_RATE_PERCENT = 8

/** Se retiene solo si el recibo supera este importe (S/). */
export const RENTA_4TA_THRESHOLD_PEN = 1500

/** Retención de 4ta (8%) de un recibo por honorarios; 0 con suspensión o hasta S/ 1,500. */
export function renta4taRetention(grossFeePen: number, suspended: boolean): number {
  const base = roundAmount(grossFeePen)
  if (suspended || !(base > RENTA_4TA_THRESHOLD_PEN)) return 0
  return roundAmount((base * RENTA_4TA_RATE_PERCENT) / 100)
}

// ── Saldos y estados ────────────────────────────────────────────────────────

export const DOCUMENT_STATUS = {
  PENDING: 'PENDING',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  ACTIVE: 'ACTIVE',
  CANCELLED: 'CANCELLED',
} as const

export function isCancelled(status: string | null | undefined): boolean {
  return status === DOCUMENT_STATUS.CANCELLED
}

/** Saldo a mostrar: anulado → null («—»), nunca un saldo abierto. */
export function displayBalance(status: string, balance: string | number | null | undefined): number | null {
  if (isCancelled(status)) return null
  const n = typeof balance === 'number' ? balance : Number(balance ?? 0)
  return Number.isFinite(n) ? n : 0
}

export type BalanceKind = 'open' | 'settled' | 'advance' | 'cancelled'

/** Negativo = anticipo / saldo a favor del cliente o pagado de más al proveedor. */
export function balanceKind(status: string, balance: string | number | null | undefined): BalanceKind {
  const value = displayBalance(status, balance)
  if (value === null) return 'cancelled'
  if (value < -0.004) return 'advance'
  if (value > 0.004) return 'open'
  return 'settled'
}

export function documentStatusVariant(status: string): 'success' | 'warning' | 'neutral' | 'error' | 'info' {
  switch (status) {
    case DOCUMENT_STATUS.PAID:
      return 'success'
    case DOCUMENT_STATUS.PARTIAL:
      return 'warning'
    case DOCUMENT_STATUS.CANCELLED:
      return 'error'
    case DOCUMENT_STATUS.ACTIVE:
      return 'info'
    default:
      return 'neutral'
  }
}

/** Vencido: con saldo, no anulado y con vencimiento anterior a hoy. */
export function isOverdue(
  doc: { status: string; dueDate: string | null; balanceAmount: string | number },
  today: string,
): boolean {
  if (!doc.dueDate || isCancelled(doc.status)) return false
  return balanceKind(doc.status, doc.balanceAmount) === 'open' && doc.dueDate.slice(0, 10) < today
}

// ── Anulación ───────────────────────────────────────────────────────────────

export const CANCEL_REASON_MIN_LENGTH = 5

export function cancelReasonViolation(reason: string): string | null {
  return reason.trim().length >= CANCEL_REASON_MIN_LENGTH
    ? null
    : `Indique el motivo (al menos ${CANCEL_REASON_MIN_LENGTH} caracteres).`
}

export const RECONCILIATION_JUSTIFICATION_MIN_LENGTH = 10

// ── Cobros / pagos en otra moneda (NIC 21) ──────────────────────────────────

export interface FxSettlementPreview {
  /** Soles que entran / salen de caja o banco. */
  cashPen: number
  /** Importe aplicado al comprobante en su moneda. */
  appliedForeign: number | null
  /** Soles aplicados al comprobante (a su TC de registro). */
  appliedPen: number
  /** + ganancia (776), − pérdida (676). */
  fxDifference: number
  /** Saldo del comprobante después de aplicar (en soles). */
  remainingPen: number
  error: string | null
}

/**
 * Vista previa de un cobro/pago: el comprobante se cancela a su TC de registro y la
 * caja/banco al TC del día; la diferencia va a 776 (ganancia) o 676 (pérdida).
 */
export function previewFxSettlement(input: {
  kind: 'COLLECTION' | 'PAYMENT'
  invoiceCurrency: string
  invoiceExchangeRate: number | null
  invoiceOpenBalancePen: number
  paymentCurrency: string
  paymentAmount: number
  dayExchangeRate: number | null
}): FxSettlementPreview {
  const empty: FxSettlementPreview = {
    cashPen: 0,
    appliedForeign: null,
    appliedPen: 0,
    fxDifference: 0,
    remainingPen: roundAmount(input.invoiceOpenBalancePen),
    error: null,
  }
  const invoiceForeign = input.invoiceCurrency !== 'PEN'
  const paymentForeign = input.paymentCurrency !== 'PEN'
  const amount = roundAmount(input.paymentAmount)
  if (!(amount > 0)) return { ...empty, error: 'Ingrese un importe mayor que cero.' }
  if (invoiceForeign && paymentForeign && input.invoiceCurrency !== input.paymentCurrency) {
    return { ...empty, error: 'La cuenta debe estar en soles o en la misma moneda del comprobante.' }
  }
  const day = input.dayExchangeRate ?? 0
  if ((invoiceForeign || paymentForeign) && !(day > 0)) {
    return { ...empty, error: 'Ingrese el tipo de cambio del día.' }
  }
  const book = input.invoiceExchangeRate ?? 0
  if (invoiceForeign && !(book > 0)) {
    return { ...empty, error: 'El comprobante no tiene tipo de cambio registrado.' }
  }
  const open = roundAmount(input.invoiceOpenBalancePen)
  const cashPen = paymentForeign ? convertToPen(amount, day) : amount
  let appliedForeign: number | null = null
  let appliedAtBook: number
  if (!invoiceForeign) {
    appliedAtBook = cashPen
  } else {
    appliedForeign = paymentForeign ? amount : roundAmount(amount / day)
    appliedAtBook = convertToPen(appliedForeign, book)
  }
  const tolerance = invoiceForeign ? Math.max(0.05, book * 0.01) : 0.001
  const settles = appliedAtBook >= open - tolerance
  const appliedPen = invoiceForeign && settles ? open : appliedAtBook
  const fx = roundAmount(input.kind === 'COLLECTION' ? cashPen - appliedPen : appliedPen - cashPen)
  const error =
    appliedAtBook > open + tolerance
      ? input.kind === 'COLLECTION'
        ? 'El cobro supera el saldo pendiente del comprobante.'
        : 'El pago supera el saldo pendiente del comprobante.'
      : null
  return {
    cashPen,
    appliedForeign,
    appliedPen: roundAmount(appliedPen),
    fxDifference: invoiceForeign || paymentForeign ? fx : 0,
    remainingPen: roundAmount(open - appliedPen),
    error,
  }
}

/** Transferencia entre monedas: cada lado en soles a su TC; diferencia → 776 / 676. */
export function previewTransferFx(input: {
  fromCurrency: string
  fromAmount: number
  fromRate: number | null
  toCurrency: string
  toAmount: number
  toRate: number | null
}): { fromPen: number; toPen: number; fxDifference: number; error: string | null } {
  const value = (currency: string, amount: number, rate: number | null): number | null => {
    if (currency === 'PEN') return roundAmount(amount)
    if (!(rate! > 0)) return null
    return convertToPen(amount, rate!)
  }
  if (!(input.fromAmount > 0) || !(input.toAmount > 0)) {
    return { fromPen: 0, toPen: 0, fxDifference: 0, error: 'Los importes deben ser mayores que cero.' }
  }
  const fromPen = value(input.fromCurrency, input.fromAmount, input.fromRate)
  const sameAmount =
    input.fromCurrency === input.toCurrency && roundAmount(input.fromAmount) === roundAmount(input.toAmount)
  const toPen = sameAmount ? fromPen : value(input.toCurrency, input.toAmount, input.toRate)
  if (fromPen === null) return { fromPen: 0, toPen: 0, fxDifference: 0, error: `Falta el tipo de cambio de ${input.fromCurrency}.` }
  if (toPen === null) return { fromPen, toPen: 0, fxDifference: 0, error: `Falta el tipo de cambio de ${input.toCurrency}.` }
  return { fromPen, toPen, fxDifference: roundAmount(toPen - fromPen), error: null }
}

// ── Fechas y periodos ───────────────────────────────────────────────────────

/** AAAA-MM-DD → dd/mm/aaaa (sin zona horaria: fecha civil). */
export function formatDocDate(value: string | null | undefined): string {
  if (!value) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value
}

const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

/** «Octubre 2026». */
export function periodLabel(year: number, month: number): string {
  return `${MONTHS[month - 1] ?? month} ${year}`
}

/** Fecha por defecto dentro del periodo: hoy si cae en él; si no, su último día. */
export function defaultDateInPeriod(year: number, month: number, today: string): string {
  const mm = String(month).padStart(2, '0')
  if (today.startsWith(`${year}-${mm}`)) return today
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${mm}-${String(last).padStart(2, '0')}`
}

/** Último día del periodo (AAAA-MM-DD). */
export function periodEndDate(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`
}

/** Periodo que contiene la fecha (año y mes). */
export function periodOfDate<T extends { year: number; month: number }>(periods: T[], date: string): T | undefined {
  const [y, m] = date.slice(0, 10).split('-').map(Number)
  return periods.find((p) => p.year === y && p.month === m)
}

export const PURCHASE_MAX_RECORDING_PERIODS = 12

/** La fecha de registro no puede ser anterior a la emisión ni más de 12 periodos después. */
export function purchaseRecordingViolation(issueDate: string, accountingDate: string): string | null {
  if (!issueDate || !accountingDate) return null
  if (accountingDate.slice(0, 10) < issueDate.slice(0, 10)) {
    return 'La fecha de registro no puede ser anterior a la fecha de emisión.'
  }
  const index = (d: string) => {
    const [y, m] = d.slice(0, 10).split('-').map(Number)
    return y! * 12 + (m! - 1)
  }
  if (index(accountingDate) - index(issueDate) > PURCHASE_MAX_RECORDING_PERIODS) {
    return `Solo puede registrarse hasta ${PURCHASE_MAX_RECORDING_PERIODS} periodos después del mes de emisión.`
  }
  return null
}

// ── Listas ──────────────────────────────────────────────────────────────────

export function paginate<T>(rows: T[], page: number, size: number): T[] {
  const start = (Math.max(1, page) - 1) * size
  return rows.slice(start, start + size)
}

export function sumBy<T>(rows: T[], pick: (row: T) => number): number {
  return roundAmount(rows.reduce((acc, r) => acc + (Number.isFinite(pick(r)) ? pick(r) : 0), 0))
}

// ── Tributos vinculados (detracción / retención / percepción) ──────────────

export type LinkedTaxKind = 'DETRACCION' | 'RETENTION' | 'PERCEPTION'

const LINKED_TAX_KIND_LABELS: Record<LinkedTaxKind, string> = {
  DETRACCION: 'Detracción',
  RETENTION: 'Retención',
  PERCEPTION: 'Percepción',
}

/** Textos del modal de anulación de cada tributo vinculado a un comprobante. */
export const LINKED_TAX_CANCEL_TEXT: Record<LinkedTaxKind, { title: string; consequence: string }> = {
  DETRACCION: {
    title: 'Anular detracción',
    consequence: 'Se revierte su asiento (o el depósito) y se restituye el saldo del comprobante.',
  },
  RETENTION: {
    title: 'Anular retención',
    consequence: 'Se revierte su asiento y el importe retenido vuelve al saldo del comprobante.',
  },
  PERCEPTION: {
    title: 'Anular percepción',
    consequence: 'Se revierte su asiento y se descuenta la percepción del saldo del comprobante.',
  },
}

/** Etiqueta del tributo para confirmar su anulación: «Retención · 15/11/2026 · S/ 35.40». */
export function linkedTaxLabel(row: { kind: LinkedTaxKind; date: string; amount: string; reference?: string | null }): string {
  const parts = [LINKED_TAX_KIND_LABELS[row.kind], formatDocDate(row.date)]
  if (row.reference) parts.push(row.reference)
  parts.push(`S/ ${roundAmount(Number(row.amount)).toFixed(2)}`)
  return parts.join(' · ')
}
