import { auditRepositoryKey } from '../../application/ports/audit.port'
import { useService } from '@shared/presentation/di/services'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import type { ListContabilidadAuditParams } from '../../domain/audit.types'
export const contabilidadAuditKeys = {
  root: ['contabilidad-audit'] as const,
  logs: (params: ListContabilidadAuditParams) =>
    [...contabilidadAuditKeys.root, 'logs', params] as const,
}

export function useContabilidadAuditLogs(params: Ref<ListContabilidadAuditParams>) {
  const auditApiRepository = useService(auditRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadAuditKeys.logs(params.value)),
    queryFn: () => auditApiRepository.list(params.value),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}

/** Solo el total de eventos de un filtro (para los KPI). */
export function useContabilidadAuditCount(params: Ref<ListContabilidadAuditParams>) {
  const auditApiRepository = useService(auditRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadAuditKeys.logs({ ...params.value, page: 1, limit: 1 })),
    queryFn: () => auditApiRepository.list({ ...params.value, page: 1, limit: 1 }),
    select: (data) => data.total,
    staleTime: 30_000,
  })
}

/** Exporta todas las páginas de un filtro (hasta `max` eventos). */
export function useContabilidadAuditExportLoader() {
  const auditApiRepository = useService(auditRepositoryKey)
  return async (params: ListContabilidadAuditParams, max = 5000) => {
    const rows = []
    for (let page = 1; rows.length < max; page++) {
      const res = await auditApiRepository.list({ ...params, page, limit: 100 })
      rows.push(...res.logs)
      if (rows.length >= res.total || !res.logs.length) break
    }
    return rows.slice(0, max)
  }
}
