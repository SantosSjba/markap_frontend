import { createServiceKey } from '@shared/application/ports/service-key'
import type { ProduccionDocumentsRepository } from '../../domain/repositories/documents.repository'
export const produccionDocumentsRepositoryKey = createServiceKey<ProduccionDocumentsRepository>(
  'produccion.features.documentos.documents',
)
