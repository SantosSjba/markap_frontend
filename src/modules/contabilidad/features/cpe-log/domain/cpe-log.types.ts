export const CONTABILIDAD_CPE_LOG_APP_SLUG = 'contabilidad'

export const CPE_DOCUMENT_KIND_LABELS: Record<string, string> = {
  FACTURA: 'Factura',
  BOLETA: 'Boleta de venta',
  NOTA_CREDITO: 'Nota de crédito',
  NOTA_DEBITO: 'Nota de débito',
  RESUMEN_DIARIO: 'Resumen diario',
  COMUNICACION_BAJA: 'Comunicación de baja',
  OTRO: 'Otro',
}

export const CPE_DOCUMENT_KIND_OPTIONS = [
  { value: 'FACTURA', label: 'Factura' },
  { value: 'BOLETA', label: 'Boleta de venta' },
  { value: 'NOTA_CREDITO', label: 'Nota de crédito' },
  { value: 'NOTA_DEBITO', label: 'Nota de débito' },
  { value: 'RESUMEN_DIARIO', label: 'Resumen diario' },
  { value: 'COMUNICACION_BAJA', label: 'Comunicación de baja' },
  { value: 'OTRO', label: 'Otro' },
] as const

/** Estados para el registro manual (los envíos reales los fija el proveedor). */
export const CPE_SUNAT_STATUS_OPTIONS = [
  { value: 'REGISTERED', label: 'Pendiente' },
  { value: 'ACCEPTED', label: 'Aceptado' },
  { value: 'REJECTED', label: 'Rechazado' },
] as const

/** Filtro de estados visibles. */
export const CPE_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'SIMULATED', label: 'Simulado' },
  { value: 'ACCEPTED', label: 'Aceptado' },
  { value: 'REJECTED', label: 'Rechazado' },
  { value: 'PENDING', label: 'Pendiente' },
] as const

export interface ContabilidadCpeLogDTO {
  id: string
  periodId: string | null
  documentKind: string
  documentRef: string
  sunatStatus: string
  xmlHash: string | null
  cdrReference: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  legalEntityId: string | null
  /** Documento de origen (SALES_INVOICE, SALES_CREDIT_NOTE…) cuando lo hay. */
  sourceType: string | null
  sourceId: string | null
  /** Etiqueta del estado que envía el backend. */
  statusLabel: string
  /** Fecha de emisión del comprobante de origen (AAAA-MM-DD). */
  issueDate: string | null
  /** Plazo de envío calculado por el backend (AAAA-MM-DD). */
  sendDeadline: string | null
  isSimulated: boolean
  ticket: string | null
  sunatResponseCode: string | null
  sunatResponseMessage: string | null
  sentAt: string | null
  acceptedAt: string | null
  /** Proveedor que procesó el envío (MOCK, NUBEFACT…). */
  providerCode?: string | null
  /** Enlaces del OSE/PSE: representación impresa, XML firmado y CDR. */
  pdfUrl?: string | null
  xmlUrl?: string | null
  cdrUrl?: string | null
  /** Hay XML / CDR guardados en MARKAP para descargar. */
  hasXml?: boolean
  hasCdr?: boolean
  lastCheckedAt?: string | null
}

export interface CreateCpeLogBody {
  periodId?: string | null
  documentKind: string
  documentRef: string
  sunatStatus?: string
  xmlHash?: string | null
  cdrReference?: string | null
  notes?: string | null
}
