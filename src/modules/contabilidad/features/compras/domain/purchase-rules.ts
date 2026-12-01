import { roundAmount } from '../../../domain/document-rules'

interface PurchaseAmounts {
  id: string
  fullNumber: string
  supplierName: string
  currencyCode: string
  exchangeRate: string | null
  balanceAmount: string
  /** Lo que se puede pagar al proveedor (backend): saldo − detracción pendiente. */
  payableToSupplierAmount: string
  detraccionAmount: string
  detraccionPaidAmount?: string | null
}

/** Detracción vinculada aún no depositada en la cuenta del proveedor (Banco de la Nación). */
export function pendingDetraccion(r: Pick<PurchaseAmounts, 'detraccionAmount' | 'detraccionPaidAmount'>): number {
  return Math.max(0, roundAmount(Number(r.detraccionAmount ?? 0) - Number(r.detraccionPaidAmount ?? 0)))
}

/**
 * Máximo a pagar al proveedor = `payableToSupplierAmount` del backend (saldo − detracción
 * pendiente). El backend rechaza un pago mayor con la misma regla.
 */
export function payableToSupplier(r: Pick<PurchaseAmounts, 'payableToSupplierAmount'>): number {
  return Math.max(0, Number(r.payableToSupplierAmount ?? 0))
}

/** Opción del modal de pago (saldo pagable en soles). */
export function purchaseSettlementOption(r: PurchaseAmounts) {
  return {
    id: r.id,
    fullNumber: r.fullNumber,
    partyName: r.supplierName,
    currencyCode: r.currencyCode,
    exchangeRate: r.exchangeRate,
    openBalancePen: String(payableToSupplier(r)),
  }
}

/**
 * Cuenta de gasto/compra por defecto: la de compras de mercaderías (6011/601), luego
 * servicios de terceros (63), luego cualquier gasto 6x. Nunca un activo (33/34) por
 * defecto: se elige a mano. Las opciones deben venir ordenadas por código.
 */
export function defaultPurchaseAccount<T extends { value: string; code: string }>(options: readonly T[]): T | undefined {
  for (const prefix of ['6011', '601', '60', '63', '6']) {
    const hit = options.find((o) => o.code.startsWith(prefix))
    if (hit) return hit
  }
  return options[0]
}

/** Clase PCGE de una cuenta de compra, para distinguir gasto de activo en la lista. */
export function purchaseAccountClassLabel(code: string): string {
  if (code.startsWith('60')) return 'Compras'
  if (code.startsWith('6')) return 'Gasto'
  if (code.startsWith('3')) return 'Activo (inmovilizado / intangible)'
  return ''
}

/** Ejemplo de serie según el tipo de comprobante del proveedor. */
export function purchaseSeriesPlaceholder(documentType: string): string {
  switch (documentType) {
    case 'BOLETA':
      return 'B001 o EB01'
    case 'RECIBO_HONORARIOS':
      return 'E001'
    case 'TICKET':
      return 'T001'
    case 'FACTURA':
    case 'NOTA_CREDITO':
    case 'NOTA_DEBITO':
      return 'F001 o E001'
    default:
      return '0001'
  }
}
