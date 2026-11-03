import { ventasFinanzasRepositoryKey } from '../../application/ports/ventas-finanzas.port'
import { useService } from '@shared/presentation/di/services'
import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { computed, unref, type Ref } from 'vue'
import type {
  CommissionListParams,
  UpdateCommissionBody,
  UpsertCompanyCommissionBody,
} from '../../domain/finanzas.types'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { invalidateQuerySubtree } from '@shared/utils/invalidateQuerySubtree'
import { invalidateVentasReportesCache } from '../../../ventas-reportes/presentation/composables/useVentasReportes'
export const ventasFinanzasKeys = {
  root: ['ventas-finanzas'] as const,
  buyerPayments: (params: object) =>
    [...ventasFinanzasKeys.root, 'buyer-payments', params] as const,
  commissions: (params: object) => [...ventasFinanzasKeys.root, 'commissions', params] as const,
  commissionStats: () => [...ventasFinanzasKeys.root, 'commission-stats'] as const,
  docCosts: (params: object) => [...ventasFinanzasKeys.root, 'doc-costs', params] as const,
  profiles: () => [...ventasFinanzasKeys.root, 'profiles'] as const,
  profitability: (closingId: string) =>
    [...ventasFinanzasKeys.root, 'profitability', closingId] as const,
  companyCommission: (closingId: string) =>
    [...ventasFinanzasKeys.root, 'company-commission', closingId] as const,
}

export function invalidateVentasFinanzasCache(qc: QueryClient) {
  return invalidateQuerySubtree(qc, ventasFinanzasKeys.root)
}

/** Cierres y finanzas comparten comisiones y costos; mantener listas alineadas. */
function invalidateVentasSalesAndFinanzas(qc: QueryClient) {
  return Promise.all([
    invalidateQuerySubtree(qc, ['ventas-sales']),
    invalidateVentasFinanzasCache(qc),
    invalidateVentasReportesCache(qc),
  ]).then(() => undefined)
}

export function useVentasBuyerPaymentsList(
  params: Ref<{
    page: number
    limit: number
    buyerClientId?: string
    saleClosingId?: string
    kind?: string
    displayStatus?: string
  }>,
) {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasFinanzasKeys.buyerPayments(params.value)),
    queryFn: () => ventasFinanzasRepository.listBuyerPayments(params.value),
  })
}

export function useVentasCreateBuyerPayment() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ventasFinanzasRepository.createBuyerPayment,
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Pago registrado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(e)),
  })
}

export function useVentasMarkBuyerPaymentPaid() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, paidAt }: { id: string; paidAt?: string | null }) =>
      ventasFinanzasRepository.markBuyerPaymentPaid(id, paidAt !== undefined ? { paidAt } : {}),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Pago marcado como pagado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(e)),
  })
}

export function useVentasCommissionsList(params: Ref<CommissionListParams>) {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasFinanzasKeys.commissions(params.value)),
    queryFn: () => ventasFinanzasRepository.listCommissions(params.value),
    placeholderData: (prev) => prev,
  })
}

/** Resumen por estado y por moneda (cada moneda por separado) */
export function useVentasCommissionStats() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: ventasFinanzasKeys.commissionStats(),
    queryFn: () => ventasFinanzasRepository.getCommissionStats(),
  })
}

export function useVentasCommissionProfiles() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: ventasFinanzasKeys.profiles(),
    queryFn: () => ventasFinanzasRepository.listCommissionProfiles(),
  })
}

export function useVentasMarkCommissionPaid() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, paidAt, accountId }: { id: string; paidAt?: string | null; accountId: string }) =>
      ventasFinanzasRepository.markCommissionPaid(id, { paidAt: paidAt || null, accountId }),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Comisión marcada como pagada')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(e)),
  })
}

export function useVentasMarkCommissionPaymentPartPaid() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ partId, paidAt, accountId }: { partId: string; paidAt?: string | null; accountId: string }) =>
      ventasFinanzasRepository.markCommissionPaymentPartPaid(partId, { paidAt: paidAt || null, accountId }),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Cuota marcada como pagada')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(e)),
  })
}

export function useVentasRecalculateCommission() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => ventasFinanzasRepository.recalculateCommission(id),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Comisión recalculada según perfil del asesor')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo recalcular', getApiErrorMessage(e)),
  })
}

export function useVentasUpdateCommission() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCommissionBody }) =>
      ventasFinanzasRepository.updateCommission(id, body),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Comisión actualizada', 'El cambio quedó registrado en el seguimiento del proceso.')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar la comisión', getApiErrorMessage(e)),
  })
}

export function useVentasUpsertCommissionProfile() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ventasFinanzasRepository.upsertCommissionProfile,
    onSuccess: () => {
      void invalidateVentasFinanzasCache(qc)
      void markapAlert.toast.success('Porcentaje guardado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(e)),
  })
}

export function useVentasDocumentationCostsList(
  params: Ref<{
    page: number
    limit: number
    saleClosingId?: string
    buyerClientId?: string
  }>,
) {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasFinanzasKeys.docCosts(params.value)),
    queryFn: () => ventasFinanzasRepository.listDocumentationCosts(params.value),
  })
}

export function useVentasCreateDocumentationCost() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ventasFinanzasRepository.createDocumentationCost,
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Costo registrado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar', getApiErrorMessage(e)),
  })
}

export function useVentasClosingProfitability(closingId: Ref<string> | string) {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasFinanzasKeys.profitability(unref(closingId))),
    queryFn: () => ventasFinanzasRepository.getProfitability(unref(closingId)),
    enabled: computed(() => !!unref(closingId)),
  })
}

/** Comisión que cobra la inmobiliaria por un cierre */
export function useVentasCompanyCommission(closingId: Ref<string>) {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  return useQuery({
    queryKey: computed(() => ventasFinanzasKeys.companyCommission(closingId.value)),
    queryFn: () => ventasFinanzasRepository.getCompanyCommission(closingId.value),
    enabled: computed(() => !!closingId.value),
  })
}

export function useVentasUpsertCompanyCommission() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ closingId, body }: { closingId: string; body: UpsertCompanyCommissionBody }) =>
      ventasFinanzasRepository.upsertCompanyCommission(closingId, body),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Comisión de la inmobiliaria guardada')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo guardar', getApiErrorMessage(e)),
  })
}

export function useVentasCollectCompanyCommission() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, paidAt, accountId }: { id: string; paidAt: string; accountId: string }) =>
      ventasFinanzasRepository.markCompanyCommissionCollected(id, { paidAt, accountId }),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('Cobro de la comisión registrado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo registrar el cobro', getApiErrorMessage(e)),
  })
}

export function useVentasCompanyCommissionPending() {
  const ventasFinanzasRepository = useService(ventasFinanzasRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => ventasFinanzasRepository.markCompanyCommissionPending(id),
    onSuccess: () => {
      void invalidateVentasSalesAndFinanzas(qc)
      void markapAlert.toast.success('La comisión volvió a pendiente')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo actualizar', getApiErrorMessage(e)),
  })
}
