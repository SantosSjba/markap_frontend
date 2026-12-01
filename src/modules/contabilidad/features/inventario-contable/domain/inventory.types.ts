export const CONTABILIDAD_INVENTORY_APP_SLUG = 'contabilidad'

export const INVENTORY_MOVEMENT_TYPE = {
  IN: 'IN',
  OUT: 'OUT',
  ADJUST: 'ADJUST',
} as const

export const INVENTORY_COST_METHOD = {
  PROMEDIO: 'PROMEDIO',
  PEPS: 'PEPS',
} as const

/**
 * Contrapartida de la entrada por compra:
 * VARIATION (Dr 20 / Cr 61) si la compra ya se registró en Compras (cuenta 60);
 * PAYABLE (Dr 20 / Cr 421) si no hay comprobante registrado en Compras.
 */
export const INVENTORY_OFFSET_TYPE = {
  VARIATION: 'VARIATION',
  PAYABLE: 'PAYABLE',
} as const

export const INVENTORY_MOVEMENT_STATUS = {
  ACTIVE: 'ACTIVE',
  ANNULLED: 'ANNULLED',
} as const

export type InventoryDirection = 'IN' | 'OUT'

/** Motivos (definen el asiento y el tipo de operación de la tabla 12). */
export const INVENTORY_REASON_LABELS: Record<string, string> = {
  COMPRA: 'Compra',
  DEVOLUCION_CLIENTE: 'Devolución de cliente',
  PRODUCCION: 'Entrada de producción',
  SALDO_INICIAL: 'Saldo inicial',
  AJUSTE: 'Ajuste de inventario',
  VENTA: 'Venta',
  CONSUMO: 'Consumo interno / salida a producción',
  MERMA: 'Merma',
  DEVOLUCION_PROVEEDOR: 'Devolución a proveedor',
}
export const INVENTORY_INBOUND_REASONS = ['COMPRA', 'DEVOLUCION_CLIENTE', 'PRODUCCION', 'SALDO_INICIAL', 'AJUSTE']
export const INVENTORY_OUTBOUND_REASONS = ['VENTA', 'CONSUMO', 'MERMA', 'DEVOLUCION_PROVEEDOR', 'AJUSTE']

export const INVENTORY_COST_METHOD_LABELS: Record<string, string> = {
  PROMEDIO: 'Promedio ponderado',
  PEPS: 'PEPS (primeras entradas, primeras salidas)',
}

export const INVENTORY_OFFSET_TYPE_LABELS: Record<string, string> = {
  VARIATION: 'Variación de existencias (61) — la compra ya está en Compras',
  PAYABLE: 'Cuentas por pagar (421) — sin comprobante en Compras',
  EXPENSE: 'Compras (601) — histórico',
}

export const INVENTORY_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Vigente',
  ANNULLED: 'Anulado',
}

/** Tabla 5 SUNAT — tipo de existencia */
export const INVENTORY_STOCK_TYPE_LABELS: Record<string, string> = {
  '01': 'Mercaderías',
  '02': 'Productos terminados',
  '03': 'Materias primas',
  '04': 'Envases',
  '05': 'Materiales auxiliares',
  '06': 'Repuestos',
  '07': 'Embalajes',
  '08': 'Subproductos',
  '09': 'Desechos y desperdicios',
  '99': 'Otros',
}

/** Tabla 10 SUNAT — comprobantes usuales en movimientos de almacén */
export const INVENTORY_DOCUMENT_TYPE_LABELS: Record<string, string> = {
  '00': 'Otros',
  '01': 'Factura',
  '03': 'Boleta de venta',
  '07': 'Nota de crédito',
  '08': 'Nota de débito',
  '09': 'Guía de remisión remitente',
  '12': 'Ticket',
  '31': 'Guía de remisión transportista',
}

/** Unidades frecuentes (la unidad SUNAT de la tabla 6 se deriva en el backend). */
export const INVENTORY_UNIT_OPTIONS = [
  { value: 'UN', label: 'Unidad (UN)' },
  { value: 'CJ', label: 'Caja (CJ)' },
  { value: 'KG', label: 'Kilogramo (KG)' },
  { value: 'G', label: 'Gramo (G)' },
  { value: 'M', label: 'Metro (M)' },
  { value: 'M2', label: 'Metro cuadrado (M2)' },
  { value: 'M3', label: 'Metro cúbico (M3)' },
  { value: 'L', label: 'Litro (L)' },
  { value: 'GLN', label: 'Galón (GLN)' },
  { value: 'TN', label: 'Tonelada (TN)' },
]

export interface InventoryCatalogDTO {
  movementTypeLabels: Record<string, string>
  costMethodLabels: Record<string, string>
  offsetTypeLabels: Record<string, string>
  reasonLabels?: Record<string, string>
  inboundReasons?: string[]
  outboundReasons?: string[]
  operationTypeLabels?: Record<string, string>
  stockTypeLabels?: Record<string, string>
  statusLabels?: Record<string, string>
}

export type InventoryStockStatus = 'OUT' | 'LOW' | 'OK'

/** Resumen del listado (sin el filtro de estado de stock) para los KPI. */
export interface InventoryItemsSummaryDTO {
  total: number
  /** Ítems activos sin stock */
  outOfStock: number
  /** Ítems activos por debajo de su mínimo */
  belowMinStock: number
  valuedTotal: string
}

export interface ContabilidadInventoryItemsResponse {
  items: ContabilidadInventoryItemDTO[]
  summary: InventoryItemsSummaryDTO
}

/** Filtro de estado de stock del listado de ítems. */
export const INVENTORY_STOCK_FILTER_OPTIONS = [
  { value: '', label: 'Todo el stock' },
  { value: 'LOW', label: 'Bajo mínimo' },
  { value: 'OUT', label: 'Sin stock' },
] as const

export interface ContabilidadInventoryItemDTO {
  id: string
  legalEntityId: string
  code: string
  description: string
  accountId: string
  accountCode: string
  accountName: string
  unit: string
  /** Unidad SUNAT (tabla 6) */
  unitCode: string
  /** Tipo de existencia (tabla 5) */
  stockType: string
  stockTypeLabel: string
  costMethod: string
  costMethodLabel: string
  quantityOnHand: string
  avgUnitCost: string
  valuedBalance: string
  /** Stock mínimo (null = sin control) */
  minStock: string | null
  /** OUT sin stock · LOW bajo mínimo · OK con stock */
  stockStatus: InventoryStockStatus
  stockStatusLabel: string
  /** Por debajo del mínimo (incluye agotados con mínimo configurado) */
  belowMinStock: boolean
  isActive: boolean
  /** Con movimientos el método de costeo y la cuenta quedan bloqueados */
  hasMovements: boolean
}

export interface ContabilidadInventoryMovementDTO {
  id: string
  itemId: string
  itemCode: string
  itemDescription: string
  periodId: string
  movementType: string
  movementTypeLabel: string
  direction: InventoryDirection
  reason: string
  reasonLabel: string
  operationType: string
  operationTypeLabel: string
  movementDate: string
  quantity: string
  unitCost: string
  totalAmount: string
  offsetType: string | null
  offsetTypeLabel: string | null
  documentType: string | null
  documentSeries: string | null
  documentNumber: string | null
  notes: string | null
  journalEntryId: string | null
  status: string
  statusLabel: string
  annulledAt: string | null
  annulReason: string | null
  reversalJournalEntryId: string | null
  runningQuantity: string | null
  runningValue: string | null
  runningUnitCost: string | null
  createdAt: string
}

export interface ContabilidadInventoryKardexLineDTO {
  id: string
  movementDate: string
  movementType: string
  direction: InventoryDirection
  reason: string
  reasonLabel: string
  operationType: string
  documentType: string | null
  documentSeries: string | null
  documentNumber: string | null
  qtyIn: string
  unitCostIn: string
  totalIn: string
  qtyOut: string
  unitCostOut: string
  totalOut: string
  quantity: string
  unitCost: string
  totalAmount: string
  runningQuantity: string
  runningUnitCost: string
  runningValue: string
  notes: string | null
  journalEntryId: string | null
}

export interface InventoryBalanceDTO {
  quantity: string
  unitCost: string
  value: string
}

export interface ContabilidadInventoryKardexDTO {
  item: ContabilidadInventoryItemDTO
  dateFrom: string | null
  dateTo: string | null
  opening: InventoryBalanceDTO
  lines: ContabilidadInventoryKardexLineDTO[]
  closing: InventoryBalanceDTO
}

export interface ContabilidadInventoryValuedLineDTO {
  itemId: string
  itemCode: string
  description: string
  accountId: string
  accountCode: string
  accountName: string
  unit: string
  costMethod: string
  costMethodLabel: string
  quantityOnHand: string
  avgUnitCost: string
  valuedBalance: string
}

export interface InventoryAccountComparisonDTO {
  accountId: string
  accountCode: string
  accountName: string
  /** Valor según kárdex */
  inventoryValue: string
  /** Saldo contable de la cuenta a la misma fecha */
  ledgerBalance: string
  difference: string
}

export interface InventoryValuedBalanceDTO {
  legalEntityId: string
  ruc: string
  legalName: string
  periodId: string | null
  asOf: string
  label: string
  lines: ContabilidadInventoryValuedLineDTO[]
  totalValue: string
  byAccount: InventoryAccountComparisonDTO[]
}

export interface InventoryFormat131LineDTO {
  itemId: string
  movementId: string | null
  period: string
  correlative: string
  establishmentCode: string
  catalogCode: string
  stockType: string
  itemCode: string
  itemDescription: string
  unitCode: string
  valuationMethod: string
  documentDate: string
  documentType: string
  documentSeries: string
  documentNumber: string
  operationType: string
  operationTypeLabel: string
  qtyIn: string
  unitCostIn: string
  totalCostIn: string
  qtyOut: string
  unitCostOut: string
  totalCostOut: string
  qtyBalance: string
  unitCostBalance: string
  totalCostBalance: string
  isOpening: boolean
}

export interface InventoryFormat131DTO {
  legalEntityId: string
  ruc: string
  legalName: string
  periodId: string
  year: number
  month: number
  periodLabel: string
  lines: InventoryFormat131LineDTO[]
  totals: { totalCostIn: string; totalCostOut: string; closingValue: string }
}

export interface CreateInventoryItemBody {
  code: string
  description: string
  accountId: string
  legalEntityId?: string
  unit?: string
  stockType?: string
  costMethod?: string
  /** Stock mínimo para la alerta «bajo mínimo» (null = sin control) */
  minStock?: number | null
}

export interface UpdateInventoryItemBody {
  description?: string
  accountId?: string
  unit?: string
  stockType?: string
  costMethod?: string
  minStock?: number | null
  isActive?: boolean
}

export interface CreateInventoryMovementBody {
  itemId: string
  periodId?: string | null
  movementType: string
  reason?: string | null
  movementDate: string
  quantity: number | string
  unitCost?: number | string
  offsetType?: string
  documentType?: string | null
  documentSeries?: string | null
  documentNumber?: string | null
  notes?: string | null
}

export interface InventoryKardexWindow {
  periodId?: string
  dateFrom?: string
  dateTo?: string
}

export interface InventoryValuedParams {
  periodId?: string
  legalEntityId?: string
  asOf?: string
}

/** Tabla 12 SUNAT — tipo de operación según el motivo */
export const INVENTORY_OPERATION_TYPE_BY_REASON: Record<string, { code: string; label: string }> = {
  VENTA: { code: '01', label: 'Venta' },
  COMPRA: { code: '02', label: 'Compra' },
  CONSUMO: { code: '10', label: 'Salida a producción' },
  MERMA: { code: '13', label: 'Mermas' },
  SALDO_INICIAL: { code: '16', label: 'Saldo inicial' },
  PRODUCCION: { code: '19', label: 'Entrada de producción' },
  DEVOLUCION_CLIENTE: { code: '24', label: 'Entrada por devolución del cliente' },
  DEVOLUCION_PROVEEDOR: { code: '25', label: 'Salida por devolución al proveedor' },
  AJUSTE: { code: '28', label: 'Ajuste por diferencia de inventario' },
}
