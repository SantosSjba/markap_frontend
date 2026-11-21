export interface ArquitecturaSupplierListItem {
  id: string
  companyName: string
  ruc: string
  contactName: string | null
  phone: string | null
  email: string | null
  linkedMaterialsCount: number
  projectItemsCount: number
  lastPurchaseAt: string | null
  updatedAt: string
}

export interface ArquitecturaSupplierCatalogLinkDto {
  id: string
  catalogMaterialId: string
  materialCode: string
  materialName: string
  category: string
  supplierSku: string | null
  notes: string | null
}

export interface ArquitecturaMaterialPurchaseDto {
  id: string
  catalogMaterialId: string | null
  materialCode: string | null
  materialName: string | null
  purchasedAt: string
  quantity: number
  unitPrice: number
  totalAmount: number
  currency: string
  invoiceRef: string | null
  notes: string | null
}

/** Partida de un presupuesto de proyecto comprada a este proveedor */
export interface ArquitecturaSupplierProjectItemDto {
  rowId: string
  description: string
  status: string
  cost: number | null
  actualCost: number | null
  paid: number
  currency: string
  project: { id: string; code: string; name: string }
}

export interface ArquitecturaSupplierStats {
  total: number
  withMaterials: number
  withProjects: number
  purchasedThisMonth: { currency: string; amount: number }[]
}

export interface ArquitecturaSupplierDetail {
  id: string
  companyName: string
  ruc: string
  contactName: string | null
  phone: string | null
  email: string | null
  catalogLinks: ArquitecturaSupplierCatalogLinkDto[]
  purchases: ArquitecturaMaterialPurchaseDto[]
  projectItems: ArquitecturaSupplierProjectItemDto[]
  updatedAt: string
}

export interface CreateArquitecturaMaterialSupplierPayload {
  companyName: string
  ruc: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
}

export interface UpdateArquitecturaMaterialSupplierPayload {
  companyName?: string
  ruc?: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
}

export interface LinkSupplierCatalogPayload {
  catalogMaterialId: string
  supplierSku?: string | null
  notes?: string | null
}

export interface RecordArquitecturaMaterialPurchasePayload {
  catalogMaterialId?: string | null
  purchasedAt: string
  quantity: number
  unitPrice: number
  currency?: string
  invoiceRef?: string | null
  notes?: string | null
}

export interface ListArquitecturaMaterialSuppliersParams {
  applicationSlug?: string
  page?: number
  limit?: number
  search?: string
}

export interface ListArquitecturaMaterialSuppliersResponse {
  data: ArquitecturaSupplierListItem[]
  total: number
  page: number
  limit: number
}
