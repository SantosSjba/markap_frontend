export const CPE_ELECTRONIC_STATUS = {
  NONE: 'NONE',
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  /** Respuesta del proveedor de pruebas: nunca equivale a «aceptado por SUNAT». */
  SIMULATED: 'SIMULATED',
  ACCEPTED: 'ACCEPTED',
  OBSERVED: 'OBSERVED',
  REJECTED: 'REJECTED',
  VOIDED: 'VOIDED',
  REGISTERED: 'REGISTERED',
} as const

export const CPE_PROVIDER = {
  MOCK: 'MOCK',
  NUBEFACT: 'NUBEFACT',
  BIZLINKS: 'BIZLINKS',
  SUNAT: 'SUNAT',
} as const

export const CPE_PROVIDER_OPTIONS = [
  {
    value: 'MOCK',
    label: 'Simulado',
    description: 'Arma el comprobante para probar, pero no lo envía a SUNAT. Sin validez tributaria.',
    icon: 'lucide:flask-conical',
  },
  {
    value: 'NUBEFACT',
    label: 'Nubefact',
    description: 'OSE/PSE: firma el comprobante y lo envía a SUNAT. Requiere RUTA y TOKEN de su cuenta.',
    icon: 'lucide:cloud-upload',
  },
  {
    value: 'BIZLINKS',
    label: 'Bizlinks',
    description: 'Próximamente.',
    icon: 'lucide:cloud',
  },
  {
    value: 'SUNAT',
    label: 'SUNAT directo',
    description: 'Próximamente (requiere certificado digital).',
    icon: 'lucide:landmark',
  },
] as const

/** Capacidades que declara el backend por proveedor integrado. */
export interface CpeProviderCapabilities {
  requiresCredentials: boolean
  usesDailySummary: boolean
  voidsBoletas: boolean
  supportsStatusQuery: boolean
}

export interface CpeProviderOptionDTO {
  code: string
  label: string
  capabilities: CpeProviderCapabilities
}

/** Resultado de «Probar conexión». */
export interface CpeConnectionTestResult {
  ok: boolean
  mensaje: string
  testedAt: string
}

export const CPE_ELECTRONIC_STATUS_LABELS: Record<string, string> = {
  NONE: 'Sin emitir',
  DRAFT: 'Borrador',
  SENT: 'Pendiente',
  SIMULATED: 'Simulado',
  ACCEPTED: 'Aceptado',
  OBSERVED: 'Aceptado con observaciones',
  REJECTED: 'Rechazado',
  VOIDED: 'Dado de baja',
  REGISTERED: 'Pendiente',
}

export function cpeElectronicStatusVariant(
  status: string,
): 'success' | 'warning' | 'neutral' | 'error' | 'info' {
  if (status === CPE_ELECTRONIC_STATUS.ACCEPTED || status === CPE_ELECTRONIC_STATUS.OBSERVED) return 'success'
  if (status === CPE_ELECTRONIC_STATUS.REJECTED) return 'error'
  if (status === CPE_ELECTRONIC_STATUS.SIMULATED) return 'info'
  if (status === CPE_ELECTRONIC_STATUS.SENT || status === CPE_ELECTRONIC_STATUS.DRAFT || status === CPE_ELECTRONIC_STATUS.REGISTERED)
    return 'warning'
  return 'neutral'
}

export interface ContabilidadCpeProviderConfigDTO {
  id: string
  legalEntityId: string
  legalEntityCode: string
  legalEntityRuc: string
  providerCode: string
  apiBaseUrl: string | null
  /** Máscara sin caracteres reales. */
  apiTokenHint: string | null
  hasApiToken: boolean
  /** El token anterior se borró al activar el cifrado: hay que volver a ingresarlo. */
  secretReentryRequired?: boolean
  certificateHint: string | null
  useSandbox: boolean
  isActive: boolean
  /** Enviar al proveedor apenas se registra la venta. */
  autoEmitOnCreate?: boolean
  /** Cuenta de detracciones del Banco de la Nación. */
  detractionAccount?: string | null
  lastTestAt?: string | null
  lastTestOk?: boolean | null
  lastTestMessage?: string | null
  updatedAt: string
}

export interface ContabilidadCpeProviderConfigResponse {
  config: ContabilidadCpeProviderConfigDTO
  providerLabels: Record<string, string>
  statusLabels?: Record<string, string>
  /** Proveedores integrados en el backend (Simulado primero). */
  providers?: CpeProviderOptionDTO[]
  /** Proveedor real en producción: los comprobantes tienen validez. */
  isRealEmission?: boolean
}

export interface UpsertCpeProviderConfigBody {
  providerCode: string
  apiBaseUrl?: string | null
  apiToken?: string | null
  certificateHint?: string | null
  useSandbox?: boolean
  isActive?: boolean
  autoEmitOnCreate?: boolean
  detractionAccount?: string | null
}

export interface TestCpeProviderConfigBody {
  providerCode?: string
  apiBaseUrl?: string | null
  apiToken?: string | null
  useSandbox?: boolean
}

export interface ContabilidadCpeEmitResultDTO {
  logId: string
  sourceType: string
  sourceId: string
  documentRef: string
  sunatStatus: string
  sunatResponseCode: string | null
  sunatResponseMessage: string | null
  xmlHash: string | null
  cdrReference: string | null
  electronicStatus: string
  statusLabel?: string
  isSimulated?: boolean
  sendDeadline?: string | null
  providerCode?: string | null
  pdfUrl?: string | null
  xmlUrl?: string | null
  cdrUrl?: string | null
  ticket?: string | null
}

/** Nota de crédito o débito de venta para emitir (fuente: contabilidad-sales/{credit,debit}-notes). */
export interface CpeSalesNoteLookupDTO {
  id: string
  kind: 'CREDIT' | 'DEBIT'
  fullNumber: string
  issueDate: string
  customerName: string
  customerRuc: string
  invoiceId: string | null
  invoiceFullNumber: string | null
  totalAmount: string
  reason: string | null
  status: string
  /** Estado del envío electrónico (null si aún no se emitió). */
  electronicStatus: string | null
  electronicStatusLabel: string | null
}

/** Factura candidata a comunicación de baja. */
export interface CpeVoidCandidateDTO {
  id: string
  fullNumber: string
  issueDate: string
  customerName: string
  totalAmount: string
  electronicStatus: string
  status: string
}
