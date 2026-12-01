export interface ContabilidadAuditLogDTO {
  id: string
  legalEntityId: string | null
  legalEntityCode: string | null
  legalEntityRuc: string | null
  entityType: string
  entityId: string | null
  action: string
  userId: string | null
  /** Nombre del usuario (null si fue una operación del sistema). */
  userName: string | null
  summary: string | null
  payload: Record<string, unknown> | null
  createdAt: string
}

export interface ContabilidadAuditLogsResponse {
  logs: ContabilidadAuditLogDTO[]
  /** Total de eventos con los filtros (paginación en el servidor). */
  total: number
  page: number
  limit: number
  /** Usuarios que aparecen en el log (para el filtro). */
  users: { id: string; name: string }[]
  actionLabels: Record<string, string>
  entityTypeLabels: Record<string, string>
}

export interface ListContabilidadAuditParams {
  entityType?: string
  action?: string
  userId?: string
  dateFrom?: string
  dateTo?: string
  /** Texto libre sobre el detalle del evento. */
  search?: string
  page?: number
  /** Tamaño de página (máximo 100). */
  limit?: number
}

/** Etiquetas en español de los campos que guarda el detalle (payload) de cada evento. */
export const CONTABILIDAD_AUDIT_PAYLOAD_KEY_LABELS: Record<string, string> = {
  entryNumber: 'N.º de asiento',
  entryKind: 'Clase de asiento',
  entryDate: 'Fecha del asiento',
  sourceType: 'Documento de origen',
  sourceId: 'Id. del documento',
  totalDebit: 'Total Debe',
  totalCredit: 'Total Haber',
  origin: 'Origen',
  originalEntryId: 'Asiento original',
  reversalEntryId: 'Asiento de reversión',
  reversalEntryNumber: 'N.º de reversión',
  reversalDate: 'Fecha de reversión',
  reversalPeriodId: 'Periodo de reversión',
  reason: 'Motivo',
  status: 'Estado',
  closedAt: 'Cerrado el',
  year: 'Año',
  month: 'Mes',
  netIncome: 'Resultado del ejercicio',
  autoClosedPeriodIds: 'Periodos cerrados con este',
  fxRevaluationEntryId: 'Asiento de diferencia de cambio',
  annualClosingEntryIds: 'Asientos del cierre anual',
  reversedEntryIds: 'Asientos revertidos',
  journalEntryId: 'Asiento',
  totalGain: 'Ganancia por diferencia de cambio',
  totalLoss: 'Pérdida por diferencia de cambio',
  lines: 'Líneas',
  accountCode: 'Cuenta',
  currencyCode: 'Moneda',
  rate: 'Tipo de cambio',
  code: 'Código',
  codes: 'Códigos',
  name: 'Nombre',
  accountType: 'Tipo de cuenta',
  classes: 'Clases PCGE',
  before: 'Antes',
  after: 'Después',
  buyRate: 'Compra',
  sellRate: 'Venta',
  rateDate: 'Fecha',
  description: 'Descripción',
  isActive: 'Activo',
  isMovement: 'Cuenta de movimiento',
}

/** Valores codificados que pueden aparecer en el detalle. */
export const CONTABILIDAD_AUDIT_VALUE_LABELS: Record<string, string> = {
  OPEN: 'Abierto',
  CLOSED: 'Cerrado',
  DRAFT: 'Borrador',
  POSTED: 'Publicado',
  REVERSED: 'Reversado',
  MANUAL: 'Manual (libro diario)',
  DOCUMENT: 'Anulación de documento',
  CLOSING: 'Reapertura de periodo',
  NORMAL: 'Normal',
  AJUSTE: 'Ajuste',
  APERTURA: 'Apertura',
  DESTINO: 'Destino',
  CIERRE: 'Cierre',
  DIFERENCIA_CAMBIO: 'Diferencia de cambio',
  REVERSION: 'Reversión',
  BUY: 'Compra',
  SELL: 'Venta',
  ASSET: 'Activo',
  LIABILITY: 'Pasivo',
  EQUITY: 'Patrimonio',
  INCOME: 'Ingreso',
  EXPENSE: 'Gasto',
  COST: 'Costo',
  ANALYTICAL: 'Analítica',
  RESULT: 'Resultado',
  SALES_INVOICE: 'Comprobante de venta',
  PURCHASE_INVOICE: 'Comprobante de compra',
  TREASURY_MOVEMENT: 'Movimiento de tesorería',
  PERIOD_CLOSING: 'Cierre de periodo',
  FX_REVALUATION: 'Diferencia de cambio',
  ACTIVE: 'Vigente',
  INACTIVE: 'Inactivo',
  CANCELLED: 'Anulado',
  PENDING: 'Pendiente',
  PARTIAL: 'Parcial',
  PAID: 'Pagado',
  RECONCILED: 'Conciliado',
  SUCCESS: 'Exitoso',
  BLOCKED: 'Bloqueado',
  WITH_WARNINGS: 'Con advertencias',
  GENERAL: 'Régimen General',
  RMT: 'Régimen MYPE Tributario',
  RER: 'Régimen Especial',
  PEN: 'Soles',
  USD: 'Dólares',
  TAXABLE: 'Gravado',
  EXEMPT: 'Exonerado',
  NON_TAXABLE: 'Inafecto',
  IN: 'Ingreso',
  OUT: 'Egreso',
  TRANSFER_IN: 'Transferencia recibida',
  TRANSFER_OUT: 'Transferencia enviada',
}

/** Claves técnicas que no aportan al usuario en el detalle (identificadores internos). */
const HIDDEN_NESTED_KEYS = new Set(['id', 'applicationId', 'legalEntityId', 'parentId', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy'])

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export function auditPayloadKeyLabel(key: string): string {
  return CONTABILIDAD_AUDIT_PAYLOAD_KEY_LABELS[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())
}

/** Valor legible: traduce códigos, fechas AAAA-MM-DD → dd/mm/aaaa, booleanos y meses. */
export function formatAuditValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (key === 'month' && typeof value === 'number') return MONTHS[value - 1] ?? String(value)
  if (Array.isArray(value)) {
    if (!value.length) return '—'
    return value.map((v) => formatAuditValue(key, v)).join(', ')
  }
  if (typeof value === 'object') {
    // Objetos anidados (antes / después): «Campo: valor · Campo: valor», sin JSON ni códigos.
    const parts = Object.entries(value as Record<string, unknown>)
      .filter(([k]) => !HIDDEN_NESTED_KEYS.has(k))
      .map(([k, v]) => `${auditPayloadKeyLabel(k)}: ${formatAuditValue(k, v)}`)
    return parts.length ? parts.join(' · ') : '—'
  }
  const text = String(value)
  if (CONTABILIDAD_AUDIT_VALUE_LABELS[text]) return CONTABILIDAD_AUDIT_VALUE_LABELS[text]!
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})(T.*)?$/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  return text
}

/**
 * Resumen legible: traduce los códigos en mayúsculas que dejaron eventos antiguos
 * («Enero 2035 → CLOSED» → «Enero 2035 → Cerrado»). Solo reemplaza palabras completas conocidas.
 */
export function formatAuditSummary(summary: string | null | undefined): string {
  if (!summary) return '—'
  return summary.replace(/\b[A-Z][A-Z_]{1,}\b/g, (token) => CONTABILIDAD_AUDIT_VALUE_LABELS[token] ?? token)
}
