export const SOL_DECLARATION_STATUS = {
  PREPARED: 'PREPARED',
  MANUAL_PENDING: 'MANUAL_PENDING',
  SUBMITTED: 'SUBMITTED',
  /** Envío simulado (sandbox): nunca equivale a una declaración presentada. */
  SIMULATED: 'SIMULATED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
} as const

export interface ContabilidadSolCredentialsDTO {
  id: string
  legalEntityId: string
  legalEntityCode: string
  legalEntityRuc: string
  solUser: string
  /** Máscara sin caracteres reales. */
  solPasswordHint: string | null
  hasSolPassword: boolean
  /** La clave anterior se borró al activar el cifrado: hay que volver a ingresarla. */
  secretReentryRequired?: boolean
  useSandbox: boolean
  isActive: boolean
  updatedAt: string
}

export interface ContabilidadSunatDeclarationLogDTO {
  id: string
  legalEntityId: string
  legalEntityCode: string
  legalEntityRuc: string
  periodId: string
  periodYear: number
  periodMonth: number
  declarationType: string
  status: string
  sunatResponseCode: string | null
  sunatResponseMessage: string | null
  packageHash: string | null
  submittedAt: string | null
  acceptedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface UpsertSolCredentialsBody {
  solUser: string
  solPassword?: string | null
  useSandbox?: boolean
  isActive?: boolean
}

/** Paquete de referencia del PDT 621 (ver buildPdt621Package en el backend). */
export interface Pdt621PackageIgv {
  ratePercent?: number
  igvRatePercent?: number
  ipmRatePercent?: number
  salesTaxableBase?: string
  debitoFiscal?: string
  purchaseTaxableBase?: string
  creditoFiscal?: string
  saldoFavorPeriodoAnterior?: string
  impuestoResultante?: string
  igvPropioPorPagar?: string
  percepcionesDelPeriodo?: string
  percepcionesPeriodosAnteriores?: string
  percepcionesAplicadas?: string
  saldoPercepcionesNoAplicadas?: string
  retencionesDelPeriodo?: string
  retencionesPeriodosAnteriores?: string
  retencionesAplicadas?: string
  saldoRetencionesNoAplicadas?: string
  igvAPagar?: string
  saldoFavorSiguientePeriodo?: string
}

export interface Pdt621PackageRenta {
  regime?: string
  ingresosNetosDelMes?: string
  metodo?: string
  metodoCodigo?: string
  tasaPercent?: string
  coeficiente?: string | null
  pagoACuenta?: string
}

export interface Pdt621Package {
  igv?: Pdt621PackageIgv
  renta?: Pdt621PackageRenta | null
  casillasReferenciales?: Record<string, string | null>
  declaracionesAparte?: {
    pdt626RetencionesIgvPracticadas?: string
    pdt697PercepcionesPracticadas?: string
    retencionesRenta4taPracticadas?: string
  }
  sunatLoadHint?: string
  [key: string]: unknown
}

export interface ContabilidadSolPdt621PackageDTO {
  logId: string
  declarationType: string
  status: string
  packageHash: string
  package: Pdt621Package
  manualInstructions: string[]
}
