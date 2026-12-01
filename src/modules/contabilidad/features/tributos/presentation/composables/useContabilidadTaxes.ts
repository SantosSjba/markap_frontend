import { contabilidadTaxesRepositoryKey as taxesRepositoryKey } from '../../application/ports/contabilidad-taxes.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import type {
  CancelWithholdingBody,
  CreateDetraccionBody,
  CreatePerceptionBody,
  CreateRetentionBody,
  PayDetraccionBody,
  WithholdingKind,
} from '../../domain/taxes.types'

export const contabilidadTaxesKeys = {
  root: ['contabilidad-taxes'] as const,
  dashboard: (periodId?: string) => [...contabilidadTaxesKeys.root, 'dashboard', periodId] as const,
  taxParameters: (date?: string) => [...contabilidadTaxesKeys.root, 'tax-parameters', date] as const,
  detraccionRates: (date?: string) => [...contabilidadTaxesKeys.root, 'detraccion-rates', date] as const,
  detracciones: (params: Record<string, string | undefined>) =>
    [...contabilidadTaxesKeys.root, 'detracciones', params] as const,
  retentions: (params: Record<string, string | undefined>) =>
    [...contabilidadTaxesKeys.root, 'retentions', params] as const,
  perceptions: (params: Record<string, string | undefined>) =>
    [...contabilidadTaxesKeys.root, 'perceptions', params] as const,
  invoicesForLink: (source: string, periodId?: string) =>
    [...contabilidadTaxesKeys.root, 'invoices-for-link', source, periodId] as const,
  paymentSources: () => [...contabilidadTaxesKeys.root, 'payment-sources'] as const,
}

export function invalidateContabilidadTaxesCache(qc: QueryClient) {
  return invalidateModuleQueries(qc, 'contabilidad')
}

export function useContabilidadTaxDashboard(periodId: Ref<string | undefined>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.dashboard(periodId.value)),
    queryFn: () => repo.getDashboard(periodId.value),
    staleTime: 10_000,
  })
}

export function useContabilidadTaxParameters(date: Ref<string | undefined>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.taxParameters(date.value)),
    queryFn: () => repo.getTaxParameters(date.value),
    staleTime: 5 * 60_000,
  })
}

/** Tasas SPOT vigentes a la fecha de la operación. */
export function useContabilidadDetraccionRates(date: Ref<string | undefined>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.detraccionRates(date.value)),
    queryFn: () => repo.listDetraccionRates(date.value),
    staleTime: 5 * 60_000,
  })
}

export function useContabilidadDetracciones(params: Ref<Record<string, string | undefined>>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.detracciones(params.value)),
    queryFn: () => repo.listDetracciones(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadRetentions(params: Ref<Record<string, string | undefined>>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.retentions(params.value)),
    queryFn: () => repo.listRetentions(params.value),
    staleTime: 10_000,
  })
}

export function useContabilidadPerceptions(params: Ref<Record<string, string | undefined>>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.perceptions(params.value)),
    queryFn: () => repo.listPerceptions(params.value),
    staleTime: 10_000,
  })
}

/** Comprobantes de venta o compra del periodo para vincular (según dirección). */
export function useContabilidadInvoicesForLink(
  source: Ref<'SALES' | 'PURCHASE'>,
  periodId: Ref<string | undefined>,
  enabled: Ref<boolean>,
) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadTaxesKeys.invoicesForLink(source.value, periodId.value)),
    queryFn: () => repo.listInvoicesForLink(source.value, { periodId: periodId.value }),
    enabled: computed(() => enabled.value && Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

export function useContabilidadTaxPaymentSources(enabled: Ref<boolean>) {
  const repo = useService(taxesRepositoryKey)
  return useQuery({
    queryKey: contabilidadTaxesKeys.paymentSources(),
    queryFn: () => repo.listPaymentSources(),
    enabled,
    staleTime: 60_000,
  })
}

function successToast(message: string) {
  return () => void markapAlert.toast.success(message)
}

export function useContabilidadCreateDetraccion() {
  const repo = useService(taxesRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateDetraccionBody) => repo.createDetraccion(body),
    onSuccess: async () => {
      await invalidateContabilidadTaxesCache(qc)
      successToast('Detracción registrada')()
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(e)),
  })
}

export function useContabilidadPayDetraccion() {
  const repo = useService(taxesRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PayDetraccionBody }) => repo.payDetraccion(id, body),
    onSuccess: async () => {
      await invalidateContabilidadTaxesCache(qc)
      successToast('Depósito de detracción registrado')()
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar el depósito', getApiErrorMessage(e)),
  })
}

export function useContabilidadCreateRetention() {
  const repo = useService(taxesRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateRetentionBody) => repo.createRetention(body),
    onSuccess: async () => {
      await invalidateContabilidadTaxesCache(qc)
      successToast('Retención registrada')()
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(e)),
  })
}

export function useContabilidadCreatePerception() {
  const repo = useService(taxesRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: CreatePerceptionBody) => repo.createPerception(body),
    onSuccess: async () => {
      await invalidateContabilidadTaxesCache(qc)
      successToast('Percepción registrada')()
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(e)),
  })
}

export function useContabilidadCancelWithholding() {
  const repo = useService(taxesRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id, body }: { kind: WithholdingKind; id: string; body: CancelWithholdingBody }) =>
      repo.cancelWithholding(kind, id, body),
    onSuccess: async () => {
      await invalidateContabilidadTaxesCache(qc)
      successToast('Registro anulado y asiento revertido')()
    },
    onError: (e) => void markapAlert.toast.error('No se pudo anular', getApiErrorMessage(e)),
  })
}

export function useFetchContabilidadPdt621Export() {
  const repo = useService(taxesRepositoryKey)
  return async function fetchContabilidadPdt621Export(periodId: string) {
    return repo.exportPdt621(periodId)
  }
}
