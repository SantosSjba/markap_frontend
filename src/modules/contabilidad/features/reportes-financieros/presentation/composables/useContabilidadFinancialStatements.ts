import { contabilidadFinancialRepositoryKey as financialRepositoryKey } from '../../application/ports/contabilidad-financial.port'
import { useService } from '@shared/presentation/di/services'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import type {
  CashFlowMethod,
  FinancialReportQuery,
  IncomeStatementFormat,
} from '../../domain/financial.types'
import { isFinancialQueryReady } from '../../domain/report-query'

export const contabilidadFinancialKeys = {
  root: ['contabilidad-financial'] as const,
  balanceSheet: (query: FinancialReportQuery | null) =>
    [...contabilidadFinancialKeys.root, 'balance-sheet', query] as const,
  incomeStatement: (query: FinancialReportQuery | null, format: IncomeStatementFormat) =>
    [...contabilidadFinancialKeys.root, 'income-statement', format, query] as const,
  cashFlow: (query: FinancialReportQuery | null, method: CashFlowMethod) =>
    [...contabilidadFinancialKeys.root, 'cash-flow', method, query] as const,
}

export function useContabilidadBalanceSheet(query: Ref<FinancialReportQuery | null>) {
  const repository = useService(financialRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadFinancialKeys.balanceSheet(query.value)),
    queryFn: () => repository.getBalanceSheet(query.value!),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useContabilidadIncomeStatement(
  query: Ref<FinancialReportQuery | null>,
  format: Ref<IncomeStatementFormat>,
) {
  const repository = useService(financialRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadFinancialKeys.incomeStatement(query.value, format.value)),
    queryFn: () => repository.getIncomeStatement(query.value!, format.value),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}

export function useContabilidadCashFlowStatement(
  query: Ref<FinancialReportQuery | null>,
  method: Ref<CashFlowMethod>,
) {
  const repository = useService(financialRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadFinancialKeys.cashFlow(query.value, method.value)),
    queryFn: () => repository.getCashFlowStatement(query.value!, method.value),
    enabled: computed(() => isFinancialQueryReady(query.value)),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}
