import type { ContabilidadAuditLogsResponse, ListContabilidadAuditParams } from '../audit.types'
export interface AuditRepository {
  list(params: ListContabilidadAuditParams): Promise<ContabilidadAuditLogsResponse>
}
