import { contabilidadPleRepositoryKey as pleRepositoryKey } from '../../application/ports/contabilidad-ple.port'
import { useService } from '@shared/presentation/di/services'
import { invalidateModuleQueries } from '@shared/utils/invalidateModuleQueries'
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import type { ContabilidadSireBook, ContabilidadSireOpportunity } from '../../domain/ple.types'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { downloadBlobFile } from '@shared/infrastructure/browser/download-file'
export const contabilidadPleKeys = {
  root: ['contabilidad-ple'] as const,
  books: () => [...contabilidadPleKeys.root, 'books'] as const,
  mandatoryProfile: () => [...contabilidadPleKeys.root, 'mandatory-profile'] as const,
  exportLogs: (periodId?: string) =>
    [...contabilidadPleKeys.root, 'export-logs', periodId] as const,
  libroMayor: (periodId?: string, accountId?: string) =>
    [...contabilidadPleKeys.root, 'libro-mayor', periodId, accountId] as const,
  register: (kind: string, periodId?: string) => [...contabilidadPleKeys.root, 'register', kind, periodId] as const,
}

export function useContabilidadPleBooks() {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: contabilidadPleKeys.books(),
    queryFn: () => pleRepository.listBooks(),
    staleTime: 60_000,
  })
}

export function useContabilidadPleMandatoryProfile() {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: contabilidadPleKeys.mandatoryProfile(),
    queryFn: () => pleRepository.getMandatoryProfile(),
    staleTime: 60_000,
  })
}

export function useContabilidadPleExportLogs(periodId: Ref<string | undefined>) {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPleKeys.exportLogs(periodId.value)),
    queryFn: () => pleRepository.listExportLogs(periodId.value, 30),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 10_000,
  })
}

export function useContabilidadLibroMayor(
  periodId: Ref<string | undefined>,
  accountId: Ref<string | undefined>,
) {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPleKeys.libroMayor(periodId.value, accountId.value)),
    queryFn: () => pleRepository.getLibroMayor(periodId.value!, accountId.value || undefined),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 10_000,
  })
}

export function useContabilidadGeneratePle() {
  const pleRepository = useService(pleRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ periodId, bookCodes }: { periodId: string; bookCodes: string[] }) =>
      pleRepository.generateBooks(periodId, bookCodes),
    onSuccess: async () => {
      await invalidateModuleQueries(qc, 'contabilidad')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo generar PLE', getApiErrorMessage(e)),
  })
}

export function useContabilidadDownloadPleZip() {
  const pleRepository = useService(pleRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ periodId, bookCodes }: { periodId: string; bookCodes: string[] }) =>
      pleRepository.downloadZip(periodId, bookCodes),
    onSuccess: async (data) => {
      downloadBlobFile(data.fileName, data.blob)
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('ZIP PLE descargado')
    },
    onError: (e) => void markapAlert.toast.error('No se pudo descargar ZIP', getApiErrorMessage(e)),
  })
}

export function useContabilidadSalesRegister(periodId: Ref<string | undefined>) {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPleKeys.register('sales', periodId.value)),
    queryFn: () => pleRepository.listSalesRegister(periodId.value!),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

export function useContabilidadPurchaseRegister(periodId: Ref<string | undefined>) {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPleKeys.register('purchases', periodId.value)),
    queryFn: () => pleRepository.listPurchaseRegister(periodId.value!),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

export function useContabilidadTreasuryRegister(periodId: Ref<string | undefined>, sourceType: 'CASH' | 'BANK') {
  const pleRepository = useService(pleRepositoryKey)
  return useQuery({
    queryKey: computed(() => contabilidadPleKeys.register(sourceType, periodId.value)),
    queryFn: () => pleRepository.listTreasuryMovements(periodId.value!, sourceType),
    enabled: computed(() => Boolean(periodId.value)),
    staleTime: 15_000,
  })
}

/** Descarga un libro PLE con su nombre oficial. */
export function useContabilidadDownloadPleBook() {
  const pleRepository = useService(pleRepositoryKey)
  return useMutation({
    mutationFn: ({ periodId, bookCode }: { periodId: string; bookCode: string }) =>
      pleRepository.generateBook(periodId, bookCode),
    onSuccess: (file) => {
      if (file.issues?.some((i) => i.severity === 'error')) {
        void markapAlert.toast.warning('El libro tiene errores de validación', 'Revise el detalle antes de presentarlo.')
      }
      downloadBlobFile(file.fileName, new Blob([file.content], { type: 'text/plain;charset=utf-8' }))
    },
    onError: (e) => void markapAlert.toast.error('No se pudo descargar el libro', getApiErrorMessage(e)),
  })
}

export function useContabilidadSireGenerate() {
  const pleRepository = useService(pleRepositoryKey)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: {
      periodId: string
      book: ContabilidadSireBook
      opportunity: ContabilidadSireOpportunity
      correlative?: number
    }) => pleRepository.downloadSire(v.periodId, v.book, { opportunity: v.opportunity, correlative: v.correlative }),
    onSuccess: async (data) => {
      downloadBlobFile(data.fileName, data.blob)
      await invalidateModuleQueries(qc, 'contabilidad')
      void markapAlert.toast.success('Archivo SIRE generado', data.fileName)
    },
    onError: (e) => void markapAlert.toast.error('No se pudo generar el archivo SIRE', getApiErrorMessage(e)),
  })
}

export function useContabilidadSireCompare() {
  const pleRepository = useService(pleRepositoryKey)
  return useMutation({
    mutationFn: (v: { periodId: string; book: ContabilidadSireBook; file: File }) =>
      pleRepository.compareSire(v.periodId, v.book, v.file),
    onError: (e) => void markapAlert.toast.error('No se pudo comparar la propuesta', getApiErrorMessage(e)),
  })
}
