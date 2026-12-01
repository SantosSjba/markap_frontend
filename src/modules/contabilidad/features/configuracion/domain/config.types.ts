import { CONTABILIDAD_APP_SLUG } from '../../../config/app.constants'
import type { ContabilidadPeriodDTO } from '../../periodos/domain/period.types'
import type { ContabilidadLegalEntityDTO } from '../../../domain/legal-entity.types'
export const CONTABILIDAD_CONFIG_APP_SLUG = CONTABILIDAD_APP_SLUG

export interface ContabilidadCompanyProfileDTO {
  ruc: string
  legalName: string
  tradeName: string | null
  fiscalAddress: string
  district: string
  province: string
  department: string
  ubigeoCode: string
}

export interface ContabilidadAppSettingsDTO {
  taxRegime: string
  isDetractionAgent: boolean
  isRetentionAgent: boolean
  isPerceptionAgent: boolean
  /** Solo se usa con igvRateMode = CUSTOM (0% se respeta). */
  igvPercent: number
  /** LEGAL (tabla IGV + IPM por fecha), REDUCED_MYPE o CUSTOM. */
  igvRateMode: ContabilidadIgvRateMode | string
  /** Obligado a SIRE (RVIE/RCE): no se generan PLE 14.1 / 8.1. */
  sireObligated: boolean
  /** Ingresos netos del ejercicio anterior (define libros obligatorios por UIT). */
  previousYearIncome: number | null
  /** Coeficiente de pagos a cuenta de renta. Nulo = sin impuesto el año anterior. */
  incomeTaxCoefficient: number | null
  currencyCode: string
  fiscalYearStartMonth: number
  amountDecimals: number
}

export interface ContabilidadDocumentSeriesDTO {
  seriesKey: string
  /** Nombre visible (solo en GET document-series). */
  label?: string
  sunatSeries: string
  lastNumber: number
  padLength: number
  isActive: boolean
  nextPreview: string
}

export interface ContabilidadConfigBootstrap {
  /** El GET no crea nada: true si falta la configuración inicial (se completa con POST setup). */
  setupRequired: boolean
  company: ContabilidadCompanyProfileDTO
  settings: ContabilidadAppSettingsDTO
  documentSeries: ContabilidadDocumentSeriesDTO[]
  legalEntities: ContabilidadLegalEntityDTO[]
  defaultLegalEntityId: string
  year: number
  periods: ContabilidadPeriodDTO[]
  monthLabels: Record<number, string>
}

/** Respuesta cruda del GET (antes de la configuración inicial, sin empresa ni parámetros). */
export type ContabilidadConfigBootstrapRaw = Omit<
  ContabilidadConfigBootstrap,
  'company' | 'settings' | 'defaultLegalEntityId'
> & {
  company: ContabilidadCompanyProfileDTO | null
  settings: ContabilidadAppSettingsDTO | null
  defaultLegalEntityId: string | null
}

/** Regímenes aplicables a empresas (el Nuevo RUS es solo para personas naturales). */
export const CONTABILIDAD_TAX_REGIME_OPTIONS = [
  { value: 'GENERAL', label: 'Régimen general (RG)' },
  { value: 'RMT', label: 'Régimen MYPE tributario (RMT)' },
  { value: 'RER', label: 'Régimen especial de renta (RER)' },
] as const

export const CONTABILIDAD_IGV_RATE_MODE = {
  LEGAL: 'LEGAL',
  REDUCED_MYPE: 'REDUCED_MYPE',
  CUSTOM: 'CUSTOM',
} as const

export type ContabilidadIgvRateMode =
  (typeof CONTABILIDAD_IGV_RATE_MODE)[keyof typeof CONTABILIDAD_IGV_RATE_MODE]

export const CONTABILIDAD_IGV_RATE_MODE_OPTIONS = [
  {
    value: 'LEGAL',
    label: 'Tasa legal por fecha',
    description: '2026: IGV 15.5% + IPM 2.5% = 18%',
    icon: 'lucide:scale',
  },
  {
    value: 'REDUCED_MYPE',
    label: 'MYPE restaurantes y hoteles',
    description: '2026: IGV 8% + IPM 2.5% = 10.5%',
    icon: 'lucide:utensils',
  },
  {
    value: 'CUSTOM',
    label: 'Personalizada',
    description: 'Usa el porcentaje que indique',
    icon: 'lucide:pencil',
  },
] as const

export const CONTABILIDAD_CURRENCY_OPTIONS = [
  { value: 'PEN', label: 'Soles (PEN)' },
  { value: 'USD', label: 'Dólares (USD)' },
] as const

export const CONTABILIDAD_DECIMALS_OPTIONS = [
  { value: 2, label: '2 decimales (S/ 1,234.50)' },
  { value: 3, label: '3 decimales' },
  { value: 4, label: '4 decimales' },
] as const

/** Parámetros tributarios vigentes a una fecha (GET contabilidad-taxes/tax-parameters). */
export interface ContabilidadIgvRateSnapshotDTO {
  rateKind: string
  validFrom: string | null
  igvPercent: number
  ipmPercent: number
  totalPercent: number
  isCustom: boolean
}

export interface ContabilidadTaxParametersDTO {
  params: {
    date: string
    year: number
    uit: number
    uitYear: number
    uitIsProvisional: boolean
    igv: ContabilidadIgvRateSnapshotDTO
    standardIgv: ContabilidadIgvRateSnapshotDTO
    regime: {
      regime: string
      validFrom: string
      annualRatePercent: number | null
      monthlyFinalRatePercent: number | null
      advanceMinimumPercent: number | null
      incomeLimitUit: number | null
      incomeLimitAmount: number | null
    }
  }
  igvRateMode: string
  igvRateModeLabels: Record<string, string>
}

export const CONTABILIDAD_FISCAL_MONTH_OPTIONS = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
] as const

export const CONTABILIDAD_DOCUMENT_SERIES_LABELS: Record<string, string> = {
  SALES_INVOICE: 'Factura de venta',
  SALES_RECEIPT: 'Boleta de venta',
  SALES_CREDIT_NOTE: 'Nota de crédito de factura',
  SALES_DEBIT_NOTE: 'Nota de débito de factura',
  SALES_RECEIPT_CREDIT_NOTE: 'Nota de crédito de boleta',
  SALES_RECEIPT_DEBIT_NOTE: 'Nota de débito de boleta',
  PURCHASE_DEBIT_NOTE: 'Nota de débito a proveedor',
}

/** Orden de las series en pantalla. */
export const CONTABILIDAD_DOCUMENT_SERIES_ORDER = Object.keys(CONTABILIDAD_DOCUMENT_SERIES_LABELS)
