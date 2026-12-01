import type {
  ListProduccionDocumentsParams,
  ListProduccionDocumentsResponse,
  ProduccionDocumentRow,
  UpdateProduccionDocumentPayload,
  UploadProduccionDocumentPayload,
} from '../document.types'
export interface ProduccionDocumentsRepository {
  list: (params: ListProduccionDocumentsParams) => Promise<ListProduccionDocumentsResponse>
  upload: (payload: UploadProduccionDocumentPayload) => Promise<ProduccionDocumentRow>
  update: (id: string, payload: UpdateProduccionDocumentPayload) => Promise<ProduccionDocumentRow>
  delete: (id: string) => Promise<undefined>
}
