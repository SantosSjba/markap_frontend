export const CONTABILIDAD_EXCHANGE_RATES_APP_SLUG = 'contabilidad'

export const DEFAULT_CURRENCY_CODE = 'USD'

export interface ContabilidadExchangeRateDTO {
  id: string
  rateDate: string
  currencyCode: string
  buyRate: string
  sellRate: string
  source: string | null
  createdAt: string
  updatedAt: string
}

export interface UpsertExchangeRateBody {
  rateDate: string
  currencyCode: string
  buyRate: number | string
  sellRate: number | string
  source?: string | null
}

export interface ListExchangeRatesParams {
  fromDate?: string
  toDate?: string
  currencyCode?: string
}

/** Naturaleza de la operación: decide si se usa el TC de compra o de venta. */
export const CONTABILIDAD_FX_NATURE_LABELS: Record<string, string> = {
  ASSET: 'Activo (caja, bancos, cuentas por cobrar)',
  SALE: 'Venta',
  COLLECTION: 'Cobranza',
  LIABILITY: 'Pasivo (cuentas por pagar, préstamos)',
  PURCHASE: 'Compra',
  PAYMENT: 'Pago',
  TAX: 'IGV y tributos',
}

/** Compra para activos/ventas/cobranzas; venta para pasivos/compras/pagos/IGV. */
export function fxSideForNature(nature: string): 'BUY' | 'SELL' {
  return ['ASSET', 'SALE', 'COLLECTION'].includes(nature) ? 'BUY' : 'SELL'
}

export const CONTABILIDAD_FX_SOURCE_LABELS: Record<string, string> = {
  SBS: 'SBS',
  SUNAT: 'SUNAT',
  MANUAL: 'Manual',
}

export interface ResolveExchangeRateParams {
  currencyCode: string
  date: string
  nature?: string
}

export interface ResolvedExchangeRateDTO {
  currencyCode: string
  requestedDate: string
  /** Fecha de la publicación usada (la última igual o anterior a la pedida). */
  rateDate: string
  isFallback: boolean
  buyRate: string
  sellRate: string
  nature: string
  side: 'BUY' | 'SELL'
  sideLabel: string
  rate: string
}
