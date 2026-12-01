export type ProduccionStockMovementType = 'IN' | 'OUT' | 'ADJUST'
export type ProduccionStockSourceType =
  | 'MANUAL'
  | 'ADJUSTMENT'
  | 'PURCHASE_RECEIPT'
  | 'WORK_ORDER'
  | 'RETURN'
  | (string & {})

/** Respuesta de las operaciones de stock: el backend permite stock negativo y avisa con `warnings`. */
export interface ProduccionStockOperationResult extends ProduccionStockMovement {
  warnings?: string[]
}

export interface ProduccionMaterial {
  id: string
  code: string
  name: string
  category: string
  unit: string
  unitCost: number
  /** Costo promedio ponderado en moneda base. */
  avgUnitCost: number
  lastPurchaseCost?: number | null
  lastPurchaseAt?: string | null
  defaultSupplierId?: string | null
  legacyCode?: string | null
  minStockQty: number
  currentStock: number
  /** Cantidad reservada por líneas de materiales de OT pendientes o en proceso. */
  committed: number
  /** Stock menos comprometido (puede ser negativo). */
  available: number
  isActive: boolean
  isLowStock: boolean
  updatedAt: string
  notes?: string | null
}

export interface ProduccionInventoryStats {
  baseCurrency: string
  active: number
  belowMin: number
  /** Σ stock × costo promedio, en moneda base. */
  inventoryValue: number
  /** Materiales con cantidad comprometida por OT abiertas. */
  committedMaterials: number
  /** Nombres anteriores (compatibilidad). */
  totalMaterials: number
  activeMaterials: number
  lowStockCount: number
  totalStockValue: number
}

/** Proveedor de un material (vínculo o proveedor por defecto). */
export interface ProduccionMaterialSupplier {
  linkId: string | null
  supplierId: string
  supplierName: string
  ruc: string | null
  defaultCurrency: string | null
  isActive: boolean
  supplierSku: string | null
  notes: string | null
  isDefault: boolean
}

export interface ProduccionStockMovement {
  id: string
  materialId: string
  materialCode: string
  materialName: string
  movementType: ProduccionStockMovementType
  quantity: number
  balanceAfter: number
  unitCost: number | null
  totalCost?: number | null
  sourceType?: ProduccionStockSourceType | null
  sourceId?: string | null
  reference: string | null
  notes: string | null
  createdAt: string
}

export interface ListMaterialsParams {
  page?: number
  limit?: number
  search?: string
  category?: string
  isActive?: boolean
  lowStockOnly?: boolean
}

export interface ListMovementsParams {
  page?: number
  limit?: number
  materialId?: string
  movementType?: ProduccionStockMovementType
  search?: string
  /** PURCHASE_RECEIPT | WORK_ORDER | ADJUSTMENT | MANUAL | RETURN */
  sourceType?: string
  /** Día de Lima (YYYY-MM-DD), inclusivo */
  from?: string
  to?: string
}

export interface CreateMaterialPayload {
  code: string
  name: string
  category: string
  unit: string
  unitCost?: number
  minStockQty?: number
  isActive?: boolean
  defaultSupplierId?: string | null
  notes?: string | null
}

export interface UpdateMaterialPayload {
  name?: string
  category?: string
  unit?: string
  unitCost?: number
  minStockQty?: number
  isActive?: boolean
  defaultSupplierId?: string | null
  notes?: string | null
}

export interface CreateMovementPayload {
  materialId: string
  movementType: ProduccionStockMovementType
  quantity: number
  unitCost?: number | null
  reference?: string | null
  notes?: string | null
}
