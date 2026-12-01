import { createServiceKey } from '@shared/application/ports/service-key'
import type { ContabilidadDocumentsRepository } from '../../domain/repositories/contabilidad-documents.repository'
export const contabilidadDocumentsRepositoryKey = createServiceKey<ContabilidadDocumentsRepository>(
  'contabilidad.documents',
)
