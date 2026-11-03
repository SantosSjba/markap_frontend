import { ventasReportesRepositoryKey } from '../../application/ports/ventas-reportes.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, type QueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { useQueryErrorToast } from '@shared/presentation/composables/useQueryErrorToast'
import { invalidateQuerySubtree } from '@shared/utils/invalidateQuerySubtree'
import type {
  VentasReportesRangeParams,
  VentasSummaryKind,
  VentasSummaryParams,
} from '../../domain/reportes.types'
/** Opciones comunes para hooks de reportes (pantallas con varias queries en paralelo suelen desactivar el toast). */
export type VentasReportesHookOptions = {
  toastOnLoadError?: boolean
}

export const ventasReportesKeys = {
  root: ['ventas-reportes'] as const,
  salesByPeriod: (p: object) => [...ventasReportesKeys.root, 'sales-by-period', p] as const,
  agentPerformance: (p: object) => [...ventasReportesKeys.root, 'agent-performance', p] as const,
  conversion: (p: object) => [...ventasReportesKeys.root, 'conversion', p] as const,
  financialFlow: (p: object) => [...ventasReportesKeys.root, 'financial-flow', p] as const,
  summary: (kind: string, p: object) => [...ventasReportesKeys.root, 'summary', kind, p] as const,
  commissions: (p: object) => [...ventasReportesKeys.root, 'commissions', p] as const,
}

export function invalidateVentasReportesCache(qc: QueryClient) {
  return invalidateQuerySubtree(qc, ventasReportesKeys.root)
}

export type { VentasReportesRangeParams } from '../../domain/reportes.types'

export function useVentasSalesByPeriodReport(
  params: Ref<VentasReportesRangeParams>,
  options?: VentasReportesHookOptions,
) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  const q = useQuery({
    queryKey: computed(() =>
      ventasReportesKeys.salesByPeriod({
        start: params.value.startDate,
        end: params.value.endDate,
        g: params.value.granularity ?? 'month',
      }),
    ),
    queryFn: () =>
      ventasReportesRepository.salesByPeriod({
        startDate: params.value.startDate,
        endDate: params.value.endDate,
        granularity: params.value.granularity ?? 'month',
      }),
    enabled: computed(() => !!params.value.startDate && !!params.value.endDate),
    retry: 1,
  })
  if (options?.toastOnLoadError !== false) {
    useQueryErrorToast(q.error, 'No se pudieron cargar los reportes', {
      burstGroup: 'ventas-reportes',
    })
  }
  return q
}

export function useVentasAgentPerformanceReport(
  params: Ref<{ startDate: string; endDate: string }>,
  options?: VentasReportesHookOptions,
) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  const q = useQuery({
    queryKey: computed(() =>
      ventasReportesKeys.agentPerformance({
        start: params.value.startDate,
        end: params.value.endDate,
      }),
    ),
    queryFn: () =>
      ventasReportesRepository.agentPerformance({
        startDate: params.value.startDate,
        endDate: params.value.endDate,
      }),
    enabled: computed(() => !!params.value.startDate && !!params.value.endDate),
    retry: 1,
  })
  if (options?.toastOnLoadError !== false) {
    useQueryErrorToast(q.error, 'No se pudieron cargar los reportes', {
      burstGroup: 'ventas-reportes',
    })
  }
  return q
}

export function useVentasConversionReport(
  params: Ref<{ startDate: string; endDate: string }>,
  options?: VentasReportesHookOptions,
) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  const q = useQuery({
    queryKey: computed(() =>
      ventasReportesKeys.conversion({
        start: params.value.startDate,
        end: params.value.endDate,
      }),
    ),
    queryFn: () =>
      ventasReportesRepository.conversion({
        startDate: params.value.startDate,
        endDate: params.value.endDate,
      }),
    enabled: computed(() => !!params.value.startDate && !!params.value.endDate),
    retry: 1,
  })
  if (options?.toastOnLoadError !== false) {
    useQueryErrorToast(q.error, 'No se pudieron cargar los reportes', {
      burstGroup: 'ventas-reportes',
    })
  }
  return q
}

export function useVentasFinancialFlowReport(
  params: Ref<{ startDate: string; endDate: string }>,
  options?: VentasReportesHookOptions,
) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  const q = useQuery({
    queryKey: computed(() =>
      ventasReportesKeys.financialFlow({
        start: params.value.startDate,
        end: params.value.endDate,
      }),
    ),
    queryFn: () =>
      ventasReportesRepository.financialFlow({
        startDate: params.value.startDate,
        endDate: params.value.endDate,
      }),
    enabled: computed(() => !!params.value.startDate && !!params.value.endDate),
    retry: 1,
  })
  if (options?.toastOnLoadError !== false) {
    useQueryErrorToast(q.error, 'No se pudieron cargar los reportes', {
      burstGroup: 'ventas-reportes',
    })
  }
  return q
}

/** Resumen por moneda de una pestaña de Reportes; solo consulta la pestaña visible */
export function useVentasReportSummary<K extends VentasSummaryKind>(
  kind: K,
  params: Ref<VentasSummaryParams>,
  enabled: Ref<boolean>,
) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasReportesKeys.summary(kind, params.value)),
    queryFn: () => ventasReportesRepository.summary(kind, params.value),
    enabled: computed(() => enabled.value && !!params.value.startDate && !!params.value.endDate),
    placeholderData: (prev) => prev,
    retry: 1,
  })
}

/** Comisiones del periodo: ingreso de la inmobiliaria y pagos a asesores, por cuenta */
export function useVentasCommissionsReport(params: Ref<{ startDate: string; endDate: string }>) {
  const ventasReportesRepository = useService(ventasReportesRepositoryKey)
  return useQuery({
    queryKey: computed(() =>
      ventasReportesKeys.commissions({ startDate: params.value.startDate, endDate: params.value.endDate }),
    ),
    queryFn: () =>
      ventasReportesRepository.commissions({ startDate: params.value.startDate, endDate: params.value.endDate }),
    enabled: computed(() => !!params.value.startDate && !!params.value.endDate),
    placeholderData: (prev) => prev,
    retry: 1,
  })
}
