export const CONTABILIDAD_JOURNAL_APP_SLUG = 'contabilidad'

export const CONTABILIDAD_JOURNAL_STATUS = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  REVERSED: 'REVERSED',
} as const

export type ContabilidadJournalStatus =
  (typeof CONTABILIDAD_JOURNAL_STATUS)[keyof typeof CONTABILIDAD_JOURNAL_STATUS]

export const CONTABILIDAD_JOURNAL_STATUS_LABELS: Record<ContabilidadJournalStatus, string> = {
  DRAFT: 'Borrador',
  POSTED: 'Publicado',
  REVERSED: 'Revertido',
}

export interface ContabilidadJournalLineDTO {
  id: string
  lineNumber: number
  accountId: string
  accountCode: string
  accountName: string
  debit: string
  credit: string
  foreignCurrency: string | null
  foreignAmount: string | null
  exchangeRate: string | null
  costCenterId: string | null
  costCenterCode: string | null
  costCenterName: string | null
  auxiliaryRuc: string | null
  auxiliaryDoc: string | null
  description: string | null
}

export interface ContabilidadJournalEntryListItemDTO {
  id: string
  periodId: string
  entryNumber: number
  entryDate: string
  description: string
  status: ContabilidadJournalStatus | string
  totalDebit: string
  totalCredit: string
  lineCount: number
  postedAt: string | null
  reversalOfId: string | null
  /** Clase de asiento (NORMAL, AJUSTE, APERTURA, CIERRE, DESTINO, DIFERENCIA_CAMBIO, REVERSION). */
  entryKind?: ContabilidadJournalEntryKind | string
  /** Documento de origen cuando el asiento es automático. */
  sourceType?: string | null
  sourceId?: string | null
}

export interface ContabilidadJournalEntryDetailDTO extends ContabilidadJournalEntryListItemDTO {
  lines: ContabilidadJournalLineDTO[]
  /** Documentos vinculados que impiden revertirlo a mano (se anula el documento). */
  linkedSources?: string[]
  /** Número del asiento original cuando este asiento es una reversión. */
  reversalOfNumber?: number | null
  /** Asiento de reversión que anuló este asiento (estado REVERSED). */
  reversedById?: string | null
  reversedByNumber?: number | null
  reversedByDate?: string | null
  createdAt: string
  updatedAt: string
}

export interface ContabilidadJournalLabels {
  statusLabels: Record<string, string>
  entryKindLabels?: Record<string, string>
  sourceTypeLabels?: Record<string, string>
}

export interface ContabilidadJournalListResponse extends ContabilidadJournalLabels {
  entries: ContabilidadJournalEntryListItemDTO[]
}

export interface ContabilidadJournalDetailResponse extends ContabilidadJournalLabels {
  entry: ContabilidadJournalEntryDetailDTO
}

export interface ReverseContabilidadJournalBody {
  /** AAAA-MM-DD; su periodo debe estar abierto. */
  reversalDate?: string | null
  reason?: string | null
}

export interface ContabilidadJournalLineBody {
  accountId: string
  debit?: number | string
  credit?: number | string
  foreignCurrency?: string | null
  foreignAmount?: number | string | null
  exchangeRate?: number | string | null
  costCenterId?: string | null
  auxiliaryRuc?: string | null
  auxiliaryDoc?: string | null
  description?: string | null
}

export interface CreateContabilidadJournalBody {
  periodId: string
  entryDate: string
  description: string
  lines: ContabilidadJournalLineBody[]
  entryKind?: string
}

export interface UpdateContabilidadJournalBody {
  entryDate?: string
  description?: string
  lines?: ContabilidadJournalLineBody[]
  entryKind?: string
}

export interface ListContabilidadJournalParams {
  periodId?: string
  status?: string
  entryKind?: string
  dateFrom?: string
  dateTo?: string
  accountId?: string
  costCenterId?: string
  search?: string
}

export interface JournalLineFormRow {
  key: string
  accountId: string
  /** Texto mientras se escribe; número si el input es type="number". */
  debit: string | number
  credit: string | number
  foreignCurrency: string
  foreignAmount: string | number
  exchangeRate: string | number
  costCenterId: string
  auxiliaryRuc: string
  auxiliaryDoc: string
  description: string
}

export const CONTABILIDAD_JOURNAL_ENTRY_KIND = {
  NORMAL: 'NORMAL',
  AJUSTE: 'AJUSTE',
  APERTURA: 'APERTURA',
  DESTINO: 'DESTINO',
  CIERRE: 'CIERRE',
  DIFERENCIA_CAMBIO: 'DIFERENCIA_CAMBIO',
  REVERSION: 'REVERSION',
} as const

export type ContabilidadJournalEntryKind =
  (typeof CONTABILIDAD_JOURNAL_ENTRY_KIND)[keyof typeof CONTABILIDAD_JOURNAL_ENTRY_KIND]

export const CONTABILIDAD_JOURNAL_ENTRY_KIND_LABELS: Record<string, string> = {
  NORMAL: 'Normal',
  AJUSTE: 'Ajuste',
  APERTURA: 'Apertura',
  DESTINO: 'Destino',
  CIERRE: 'Cierre',
  DIFERENCIA_CAMBIO: 'Diferencia de cambio',
  REVERSION: 'Reversión',
}

/** Clases que el usuario puede elegir en un asiento manual. */
export const CONTABILIDAD_MANUAL_ENTRY_KINDS = ['NORMAL', 'AJUSTE'] as const

export const CONTABILIDAD_JOURNAL_SOURCE_TYPE_LABELS: Record<string, string> = {
  SALES_INVOICE: 'Comprobante de venta',
  SALES_CREDIT_NOTE: 'Nota de crédito de venta',
  SALES_DEBIT_NOTE: 'Nota de débito de venta',
  SALES_COLLECTION: 'Cobranza',
  PURCHASE_INVOICE: 'Comprobante de compra',
  PURCHASE_CREDIT_NOTE: 'Nota de crédito de compra',
  PURCHASE_DEBIT_NOTE: 'Nota de débito de compra',
  PURCHASE_PAYMENT: 'Pago a proveedor',
  TREASURY_MOVEMENT: 'Movimiento de tesorería',
  DETRACCION: 'Detracción',
  RETENTION: 'Retención',
  PERCEPTION: 'Percepción',
  INVENTORY_MOVEMENT: 'Movimiento de inventario',
  PERIOD_CLOSING: 'Cierre de periodo',
  FX_REVALUATION: 'Diferencia de cambio',
}

export const CONTABILIDAD_JOURNAL_ENTRY_KIND_FILTER_OPTIONS = [
  { value: '', label: 'Todas las clases' },
  ...Object.entries(CONTABILIDAD_JOURNAL_ENTRY_KIND_LABELS).map(([value, label]) => ({ value, label })),
]

export const CONTABILIDAD_JOURNAL_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'DRAFT', label: 'Borrador' },
  { value: 'POSTED', label: 'Publicado' },
  { value: 'REVERSED', label: 'Revertido' },
]
