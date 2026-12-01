export interface ProduccionFurnitureImageDto {
  id: string
  sortOrder: number
  url: string
}

export interface ProduccionFurnitureBomLineDto {
  id: string
  sortOrder: number
  materialId: string | null
  materialName: string
  unit: string
  quantity: number
  unitCost: number | null
  wastePercent: number | null
  notes: string | null
}

/** Con `materialId` el backend copia nombre, unidad y costo del material; sin él son obligatorios. */
export interface ProduccionFurnitureBomLineInput {
  materialId?: string | null
  materialName?: string
  unit?: string
  quantity: number
  unitCost?: number | null
  wastePercent?: number | null
  notes?: string | null
}

export interface ProduccionFurnitureListItem {
  id: string
  code: string
  name: string
  category: string
  referencePrice: number
  referencePriceCurrency: string
  isCustom: boolean
  customClientName: string | null
  legacyCode: string | null
  isActive: boolean
  imageCount: number
  bomLineCount: number
  updatedAt: string
}

export interface ProduccionFurnitureDetail {
  id: string
  code: string
  name: string
  category: string
  description: string | null
  widthCm: number | null
  depthCm: number | null
  heightCm: number | null
  referencePrice: number
  referencePriceCurrency: string
  technicalSheetUrl: string | null
  notes: string | null
  isActive: boolean
  isCustom: boolean
  customClientName: string | null
  originQuotationId: string | null
  finish: string | null
  material: string | null
  finishedStockQty: number
  finishedStockAvgCost: number
  legacyCode: string | null
  images: ProduccionFurnitureImageDto[]
  bomLines: ProduccionFurnitureBomLineDto[]
  updatedAt: string
}

export interface CreateProduccionFurniturePayload {
  /** Opcional: si se omite el backend genera MUE-<CAT>-nnnn. */
  code?: string
  name: string
  finish?: string | null
  material?: string | null
  referencePriceCurrency?: string
  category: string
  description?: string | null
  widthCm?: number | null
  depthCm?: number | null
  heightCm?: number | null
  referencePrice: number
  technicalSheetUrl?: string | null
  notes?: string | null
  isActive?: boolean
  imageUrls?: string[]
  bomLines?: ProduccionFurnitureBomLineInput[]
}

export interface UpdateProduccionFurniturePayload {
  name?: string
  finish?: string | null
  material?: string | null
  referencePriceCurrency?: string
  category?: string
  description?: string | null
  widthCm?: number | null
  depthCm?: number | null
  heightCm?: number | null
  referencePrice?: number
  technicalSheetUrl?: string | null
  notes?: string | null
  isActive?: boolean
  imageUrls?: string[]
  bomLines?: ProduccionFurnitureBomLineInput[]
}

export interface ListProduccionFurnitureParams {
  applicationSlug?: string
  page?: number
  limit?: number
  search?: string
  category?: string
  isActive?: boolean
  /** Incluye fichas a medida (por defecto el backend las excluye). */
  includeCustom?: boolean
}

export interface ListProduccionFurnitureResponse {
  data: ProduccionFurnitureListItem[]
  total: number
  page: number
  limit: number
}

export interface ProduccionFurnitureStats {
  total: number
  active: number
  inactive: number
}

export interface FurnitureCostingQuery {
  utility?: number
  currency?: string
  exchangeRate?: number
}

export interface FurnitureCostingBomLine {
  id: string
  materialId: string | null
  description: string
  unit: string
  effectiveQty: number
  unitCost: number
  subtotal: number
  linkedToInventory: boolean
}

/** Respuesta de `GET /produccion-furniture/:id/costing`; el desglose va en moneda base. */
export interface FurnitureCostingResult {
  furnitureId: string
  currency: string
  baseCurrency: string
  exchangeRate: number
  utilityPercent: number
  breakdown: { materials: number; labor: number; extras: number; total: number }
  suggestedUnitPrice: number | null
  lines: { bom: FurnitureCostingBomLine[] }
}
