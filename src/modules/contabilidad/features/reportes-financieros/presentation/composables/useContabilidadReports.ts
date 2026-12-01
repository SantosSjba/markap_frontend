import { contabilidadReportsRepositoryKey as reportsRepositoryKey } from '../../application/ports/contabilidad-reports.port'
import { useService } from '@shared/presentation/di/services'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import type { FinancialReportQuery } from '../../domain/financial.types'
import { isFinancialQueryReady } from '../../domain/report-query'

export const contabilidadReportsKeys = {
  root: ['contabilidad-reports'] as const,
  dashboard: (query: FinancialReportQuery | null) =>
    [...contabilidadReportsKeys.root, 'dashboard', query] as const,
  trialBalance: (query: FinancialReportQuery | null, costCenterId?: string) =>
    [...contabilidadReportsKeys.root, 'trial-balance', query, costCenterId] as const,
  analysis: (query: FinancialReportQuery | null) =>
    [...contabilidadReportsKeys.root, 'analysis', query] as const,
  cashTreasury: (periodId?: string) =>
    [...contabilidadReportsKeys.root, 'cash-treasury', periodId] as const,
  monthlyResults: (legalEntityId: string | undefined, year: number) =>
    [...contabilidadReportsKeys.root, 'monthly-results', legalEntityId, year] as const,
}

/** KPIs con la selección común de reportes (la misma de los estados financieros). */
export function useContabilidadReportsDashboard(query: Ref<FinancialReportQuery | null>) {
  const reportsRepository = useService(reportsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadReportsKeys.dashboard(query.value)),
    queryFn: () => reportsRepository.getDashboard(query.value!),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useContabilidadTrialBalance(
  query: Ref<FinancialReportQuery | null>,
  costCenterId: Ref<string | undefined>,
) {
  const reportsRepository = useService(reportsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadReportsKeys.trialBalance(query.value, costCenterId.value)),
    queryFn: () => reportsRepository.getTrialBalance(query.value!, costCenterId.value || undefined),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useContabilidadFinancialAnalysis(query: Ref<FinancialReportQuery | null>) {
  const reportsRepository = useService(reportsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadReportsKeys.analysis(query.value)),
    queryFn: () => reportsRepository.getFinancialAnalysis(query.value!),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useContabilidadCashFlowTreasury(periodId: Ref<string | undefined>) {
  const reportsRepository = useService(reportsRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadReportsKeys.cashTreasury(periodId.value)),
    queryFn: () => reportsRepository.getCashFlowTreasury(periodId.value!),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

/**
 * Ventas netas, ingresos, gastos y resultado de cada mes del año en una sola consulta
 * (GET contabilidad-reports/monthly-results). `upToMonth` recorta los meses posteriores.
 */
export function useContabilidadMonthlyIncome(
  year: Ref<number | undefined>,
  legalEntityId: Ref<string | undefined>,
  upToMonth?: Ref<number | undefined>,
) {
  const repository = useService(reportsRepositoryKey)
  const query = useQuery({
    queryKey: computed(() => contabilidadReportsKeys.monthlyResults(legalEntityId.value, year.value ?? 0)),
    queryFn: () => repository.getMonthlyResults(year.value!, legalEntityId.value),
    enabled: computed(() => Boolean(legalEntityId.value && year.value)),
    staleTime: 60_000,
  })
  const loading = computed(() => query.isPending.value && Boolean(legalEntityId.value && year.value))
  const byPeriod = computed(() =>
    (query.data.value?.months ?? [])
      .filter((m) => !upToMonth?.value || m.month <= upToMonth.value)
      .map((m) => ({
        id: `${query.data.value!.year}-${m.month}`,
        year: query.data.value!.year,
        month: m.month,
        netSales: Number(m.netSales),
        income: Number(m.income),
        expenses: Number(m.expenses),
        netIncome: Number(m.result),
      })),
  )
  return { loading, byPeriod, query }
}
