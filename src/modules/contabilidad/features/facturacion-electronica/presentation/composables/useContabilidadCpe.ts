import { contabilidadCpeRepositoryKey as cpeRepositoryKey } from '../../application/ports/contabilidad-cpe.port'
import { useService } from '@shared/presentation/di/services'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { computed, type Ref } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { activeLegalEntityIdRef } from '../../../../config/api-scope'
import { isSecretsKeyMissing } from '../../../declaraciones-sol/domain/sol.rules'
import { SECRETS_KEY_MISSING_MESSAGE } from '../../../declaraciones-sol/presentation/composables/useContabilidadSol'
import type {
  ContabilidadCpeEmitResultDTO,
  TestCpeProviderConfigBody,
  UpsertCpeProviderConfigBody,
} from '../../domain/cpe.types'

export const contabilidadCpeKeys = {
  root: ['contabilidad-cpe'] as const,
  providerConfig: (legalEntityId?: string) => [...contabilidadCpeKeys.root, 'provider-config', legalEntityId] as const,
  salesNotes: (kind: string, periodId?: string) => [...contabilidadCpeKeys.root, 'sales-notes', kind, periodId] as const,
  voidCandidates: (periodId?: string, includeBoletas?: boolean) =>
    [...contabilidadCpeKeys.root, 'void-candidates', periodId, includeBoletas ?? false] as const,
}

export function useContabilidadCpeProviderConfig() {
  const cpeRepository = useService(cpeRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadCpeKeys.providerConfig(activeLegalEntityIdRef.value)),
    queryFn: () => cpeRepository.getProviderConfig(),
    staleTime: 30_000,
  })
}

export function useContabilidadSaveCpeProviderConfig() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpsertCpeProviderConfigBody) => cpeRepository.saveProviderConfig(body),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Configuración de facturación electrónica guardada')
    },
    onError: (e) =>
      void markapAlert.toast.error(
        'No se pudo guardar',
        isSecretsKeyMissing(e) ? SECRETS_KEY_MISSING_MESSAGE : getApiErrorMessage(e),
      ),
  })
}

/** «Probar conexión»: el resultado se muestra en la pantalla (no como aviso flotante). */
export function useContabilidadTestCpeConnection() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: TestCpeProviderConfigBody) => cpeRepository.testProviderConfig(body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: contabilidadCpeKeys.root })
    },
    onError: (e) =>
      void markapAlert.toast.error(
        'No se pudo probar la conexión',
        isSecretsKeyMissing(e) ? SECRETS_KEY_MISSING_MESSAGE : getApiErrorMessage(e),
      ),
  })
}

/** «Consultar estado» de un envío pendiente en el OSE/PSE. */
export function useContabilidadRefreshCpeStatus() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (logId: string) => cpeRepository.refreshDocumentStatus(logId),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      notifyEmit(result)
    },
    onError: (e) => void markapAlert.toast.error('No se pudo consultar el estado', getApiErrorMessage(e)),
  })
}

/** Aviso según el resultado: «Simulado» nunca se presenta como aceptado por SUNAT. */
function notifyEmit(result: ContabilidadCpeEmitResultDTO) {
  if (result.isSimulated || result.electronicStatus === 'SIMULATED' || result.sunatStatus === 'SIMULATED') {
    void markapAlert.toast.info(`Simulado: ${result.documentRef}`, 'No se envió a SUNAT (proveedor de pruebas).')
  } else if (result.sunatStatus === 'ACCEPTED' || result.sunatStatus === 'OBSERVED') {
    void markapAlert.toast.success(`Aceptado: ${result.documentRef}`)
  } else if (result.sunatStatus === 'REJECTED') {
    void markapAlert.toast.error(`Rechazado: ${result.documentRef}`, result.sunatResponseMessage ?? undefined)
  } else {
    void markapAlert.toast.info(
      `Pendiente: ${result.documentRef}`,
      result.sunatResponseMessage ?? result.statusLabel ?? 'Pendiente de respuesta. Use «Consultar estado» más tarde.',
    )
  }
}

export function useContabilidadEmitSalesInvoice() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (invoiceId: string) => cpeRepository.emitSalesInvoice(invoiceId),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      notifyEmit(result)
    },
    onError: (e) => void markapAlert.toast.error('Emisión fallida', getApiErrorMessage(e)),
  })
}

export function useContabilidadEmitSalesNote() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { kind: 'CREDIT' | 'DEBIT'; noteId: string; reasonCode?: string | null }) =>
      cpeRepository.emitSalesNote(v.kind, v.noteId, v.reasonCode),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      notifyEmit(result)
    },
    onError: (e) => void markapAlert.toast.error('Emisión fallida', getApiErrorMessage(e)),
  })
}

export function useContabilidadSendDailySummary() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (issueDate: string) => cpeRepository.sendDailySummary(issueDate),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      notifyEmit(result)
    },
    onError: (e) => void markapAlert.toast.error('No se pudo enviar el resumen diario', getApiErrorMessage(e)),
  })
}

export function useContabilidadVoidInvoices() {
  const cpeRepository = useService(cpeRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { invoiceIds: string[]; reason: string }) => cpeRepository.voidInvoices(v.invoiceIds, v.reason),
    onSuccess: async (result) => {
      await invalidateModuleQueries(qc, 'contabilidad')
      notifyEmit(result)
    },
    onError: (e) => void markapAlert.toast.error('No se pudo comunicar la baja', getApiErrorMessage(e)),
  })
}

export function useContabilidadDownloadCpeArtifact() {
  const cpeRepository = useService(cpeRepositoryKey)
  return async (logId: string, kind: 'xml' | 'cdr') => {
    try {
      await cpeRepository.downloadArtifact(logId, kind)
    } catch (e) {
      void markapAlert.toast.error(kind === 'xml' ? 'No se pudo descargar el XML' : 'No se pudo descargar el CDR', getApiErrorMessage(e))
    }
  }
}

export function useContabilidadCpeSalesNotes(
  kind: Ref<'CREDIT' | 'DEBIT'>,
  periodId: Ref<string | undefined>,
  enabled: Ref<boolean>,
) {
  const cpeRepository = useService(cpeRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadCpeKeys.salesNotes(kind.value, periodId.value)),
    queryFn: () => cpeRepository.listSalesNotes(kind.value, periodId.value),
    enabled: computed(() => enabled.value && Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

export function useContabilidadCpeVoidCandidates(
  periodId: Ref<string | undefined>,
  enabled: Ref<boolean>,
  includeBoletas?: Ref<boolean>,
) {
  const cpeRepository = useService(cpeRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadCpeKeys.voidCandidates(periodId.value, includeBoletas?.value)),
    queryFn: () => cpeRepository.listVoidCandidates(periodId.value, includeBoletas?.value ?? false),
    enabled: computed(() => enabled.value && Boolean(periodId.value)),
    staleTime: 15_000,
  })
}
