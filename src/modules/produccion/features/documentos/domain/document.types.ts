/** Entidades a las que puede vincularse un documento (como máximo una). */
export type ProduccionDocumentLinkKind = 'order' | 'workOrder' | 'quotation' | 'furniture' | 'supplier'

/** Campo del backend por cada tipo de vínculo. */
export const DOCUMENT_LINK_FIELD: Record<ProduccionDocumentLinkKind, DocumentLinkField> = {
  order: 'orderId',
  workOrder: 'workOrderId',
  quotation: 'quotationId',
  furniture: 'furnitureId',
  supplier: 'supplierId',
}

export type DocumentLinkField = 'orderId' | 'workOrderId' | 'quotationId' | 'furnitureId' | 'supplierId'

/** Filtro/vínculo fijo de una ficha: una sola clave. `clientId` solo filtra (no se puede vincular). */
export type ProduccionDocumentFixedLink = Partial<Record<DocumentLinkField | 'clientId', string>>

export interface ProduccionDocumentRow {
  id: string
  docType: string
  title: string
  archivoId: string | null
  fileUrl: string | null
  notes: string | null
  orderId: string | null
  workOrderId: string | null
  quotationId: string | null
  furnitureId: string | null
  supplierId: string | null
  linkLabel: string | null
  downloadUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface ListProduccionDocumentsParams extends ProduccionDocumentFixedLink {
  page: number
  limit: number
  docType?: string
  search?: string
}

export interface ListProduccionDocumentsResponse {
  data: ProduccionDocumentRow[]
  total: number
  page: number
  limit: number
}

export interface UploadProduccionDocumentPayload extends ProduccionDocumentFixedLink {
  file: File
  docType: string
  title: string
  notes?: string | null
}

export interface UpdateProduccionDocumentPayload {
  title?: string
  docType?: string
  notes?: string | null
}
