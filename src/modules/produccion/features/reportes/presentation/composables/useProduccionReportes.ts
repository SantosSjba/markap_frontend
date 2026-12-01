import { produccionReportesRepositoryKey } from '../../application/ports/reportes.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import { useQueryErrorToast } from '@shared/presentation/composables/useQueryErrorToast'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import type { ProduccionReportByKind, ProduccionReportKind, ProduccionReportRange } from '../../domain/reportes.types'
export const produccionReportesKeys = {
  root: ['produccion-reportes', PRODUCCION_APP_SLUG] as const,
  report: (kind: ProduccionReportKind, range: ProduccionReportRange) =>
    [...produccionReportesKeys.root, kind, range.from, range.to] as const,
  dashboard: () => [...produccionReportesKeys.root, 'dashboard'] as const,
}

/** Un reporte del periodo; las pestañas y los KPIs de cabecera comparten la caché. */
export function useProduccionReport<K extends ProduccionReportKind>(
  kind: K,
  range: Ref<ProduccionReportRange>,
  enabled: Ref<boolean> | boolean = true,
) {
  const api = useService(produccionReportesRepositoryKey)
  return useQuery<ProduccionReportByKind[K]>({
    queryKey: computed(() => produccionReportesKeys.report(kind, range.value)),
    queryFn: () => api.getReport(kind, range.value),
    enabled: computed(() => !!range.value.from && !!range.value.to && unref(enabled)),
    staleTime: 60_000,
    retry: 1,
  })
}

export function useProduccionDashboard() {
  const api = useService(produccionReportesRepositoryKey)
  const q = useQuery({
    queryKey: produccionReportesKeys.dashboard(),
    queryFn: () => api.getDashboard(),
    staleTime: 30_000,
    retry: 1,
  })
  useQueryErrorToast(q.error, 'No se pudo cargar el dashboard', { burstGroup: 'produccion-dashboard' })
  return q
}
