import { contabilidadFinancialRepositoryKey as financialRepositoryKey } from '../../application/ports/contabilidad-financial.port'
import { useService } from '@shared/presentation/di/services'
import { ref } from 'vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { triggerBlobDownload } from '@shared/presentation/downloads/download-blob'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type {
  FinancialExportFormat,
  FinancialExportKind,
  FinancialExportRequest,
} from '../../domain/financial-export.types'
import { isFinancialQueryReady } from '../../domain/report-query'
export type { FinancialExportKind, FinancialExportFormat }

function parseFileName(disposition: string | undefined, fallback: string): string {
  const match = disposition?.match(/filename="?([^";\n]+)"?/i)
  return match?.[1]?.trim() || fallback
}

/** Exporte de los reportes desde el backend (Excel numérico y PDF con cabecera del RUC). */
export function useContabilidadFinancialExport() {
  const financialRepository = useService(financialRepositoryKey)
  const exportingFormat = ref<FinancialExportFormat | null>(null)

  async function exportReport(request: FinancialExportRequest) {
    if (!isFinancialQueryReady(request.query) || exportingFormat.value) return
    exportingFormat.value = request.format
    try {
      const response = await financialRepository.downloadExport(request)
      const ext = request.format === 'pdf' ? 'pdf' : 'xlsx'
      const disposition =
        response.headers['content-disposition'] ?? response.headers['Content-Disposition']
      const fileName = parseFileName(
        typeof disposition === 'string' ? disposition : undefined,
        `${request.kind}.${ext}`,
      )
      triggerBlobDownload(response.data, fileName)
      void markapAlert.toast.success(request.format === 'pdf' ? 'PDF generado' : 'Excel generado')
    } catch (e) {
      void markapAlert.toast.error('No se pudo exportar el reporte', getApiErrorMessage(e))
    } finally {
      exportingFormat.value = null
    }
  }

  return { exportReport, exportingFormat }
}
