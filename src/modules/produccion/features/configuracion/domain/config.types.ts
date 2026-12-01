import type { CurrencyCode } from '@shared/utils/money'
import { PRODUCCION_APP_SLUG } from '../../../config/app.constants'
export const PRODUCCION_CONFIG_APP_SLUG = PRODUCCION_APP_SLUG

export interface ProduccionAppSettingsDTO {
  igvPercent: number
  woodWastePercent: number
  quotationValidDays: number
  /** Utilidad por defecto del precio sugerido; si el backend no la expone se usa 30. */
  defaultUtilityPercent?: number
  /** Moneda base del módulo; el backend aún no la expone (se asume PEN). */
  baseCurrency?: CurrencyCode
  /** Moneda por defecto de las cotizaciones nuevas. */
  defaultQuoteCurrency?: CurrencyCode
  /** % de adelanto por defecto (50). */
  defaultDepositPercent?: number
  /** Plazo de entrega por defecto en días (20). */
  defaultLeadTimeDays?: number
  /** Si los precios de venta incluyen IGV. */
  pricesIncludeIgv?: boolean
}

export interface ProduccionFurnitureCategoryDTO {
  id?: string
  code: string
  label: string
  sortOrder: number
  isActive: boolean
}

export interface ProduccionMaterialCategoryDTO {
  id?: string
  code: string
  label: string
  sortOrder: number
  isActive: boolean
  /** Si la categoría lleva desperdicio al costear (tableros). */
  appliesWaste: boolean
}

export interface ProduccionProductionStageDTO {
  id?: string
  stageKey: string
  label: string
  sortOrder: number
  isActive: boolean
}

export interface ProduccionUnitDTO {
  id?: string
  code: string
  label: string
  sortOrder: number
  isActive: boolean
}

export interface ProduccionNumberingSeriesDTO {
  seriesKey: string
  prefix: string
  lastNumber: number
  padLength: number
  includeYear: boolean
  nextPreview: string
}

export interface ProduccionPaymentMethodDTO {
  id?: string
  code: string
  label: string
  sortOrder: number
  isActive: boolean
}

/** Tipo de documento configurable (el código es el `docType` que valida el backend). */
export interface ProduccionDocumentTypeDTO {
  id?: string
  code: string
  label: string
  sortOrder: number
  isActive: boolean
}

export interface ProduccionConfigBootstrap {
  settings: ProduccionAppSettingsDTO
  furnitureCategories: ProduccionFurnitureCategoryDTO[]
  materialCategories: ProduccionMaterialCategoryDTO[]
  productionStages: ProduccionProductionStageDTO[]
  units: ProduccionUnitDTO[]
  numbering: ProduccionNumberingSeriesDTO[]
  /** Formas de pago (el bootstrap del backend las incluye). */
  paymentMethods?: ProduccionPaymentMethodDTO[]
  /** Tipos de documento activos e inactivos. */
  documentTypes?: ProduccionDocumentTypeDTO[]
  /** Ya hay movimientos, cotizaciones, pedidos u OT: la moneda base no se puede cambiar. */
  baseCurrencyLocked?: boolean
}

export const PRODUCCION_NUMBERING_LABELS: Record<string, string> = {
  FURNITURE: 'Muebles',
  WORK_ORDER: 'Órdenes de trabajo',
  QUOTATION: 'Cotizaciones',
  PURCHASE_ORDER: 'Órdenes de compra',
  ORDER: 'Pedidos',
  DELIVERY: 'Entregas',
}
