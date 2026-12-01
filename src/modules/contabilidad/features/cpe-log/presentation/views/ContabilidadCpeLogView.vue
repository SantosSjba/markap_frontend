<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatPeriodName } from '../../../tributos/domain/taxes.rules'
import { fmtDate } from '../../../tributos/presentation/format'
import { useClientPagination } from '../../../tributos/presentation/composables/useClientPagination'
import {
  useContabilidadCpeProviderConfig,
  useContabilidadDownloadCpeArtifact,
  useContabilidadRefreshCpeStatus,
} from '../../../facturacion-electronica/presentation/composables/useContabilidadCpe'
import { cpeEmissionMode, cpeProviderCapabilities } from '../../../facturacion-electronica/domain/cpe.rules'
import {
  CPE_LOG_STATUS_LABELS,
  canRefreshCpeStatus,
  cpeLogLinks,
  cpeLogDeadline,
  cpeLogDeadlineState,
  cpeLogResponse,
  cpeLogStatusGroup,
  summarizeCpeLogs,
  type CpeLogStatusGroup,
} from '../../domain/cpe-log.rules'
import {
  CPE_DOCUMENT_KIND_LABELS,
  CPE_DOCUMENT_KIND_OPTIONS,
  CPE_STATUS_FILTER_OPTIONS,
  type ContabilidadCpeLogDTO,
} from '../../domain/cpe-log.types'
import { useContabilidadCpeLogs } from '../composables/useContabilidadCpeLog'
import ContabilidadCpeNoteEmitModal from '../components/ContabilidadCpeNoteEmitModal.vue'
import ContabilidadCpeDailySummaryModal from '../components/ContabilidadCpeDailySummaryModal.vue'
import ContabilidadCpeVoidModal from '../components/ContabilidadCpeVoidModal.vue'
import ContabilidadCpeLogFormModal from '../components/ContabilidadCpeLogFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
const today = toCalendarDateString()

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const kindFilter = ref('')
const statusFilter = ref('')
const listParams = computed(() => ({
  periodId: periodId.value,
  documentKind: kindFilter.value || undefined,
  search: search.value.trim() || undefined,
}))
const { data, isLoading } = useContabilidadCpeLogs(listParams)
const { data: providerData } = useContabilidadCpeProviderConfig()
const isMock = computed(() => providerData.value?.config.providerCode === 'MOCK')
const emissionMode = computed(() =>
  providerData.value ? cpeEmissionMode(providerData.value.config) : 'SIMULATED',
)
const providerCapabilities = computed(() =>
  cpeProviderCapabilities(providerData.value?.providers, providerData.value?.config.providerCode),
)
const downloadArtifact = useContabilidadDownloadCpeArtifact()
const refreshStatus = useContabilidadRefreshCpeStatus()

const logs = computed(() => data.value?.logs ?? [])
const filtered = computed(() =>
  statusFilter.value ? logs.value.filter((l) => cpeLogStatusGroup(l) === statusFilter.value) : logs.value,
)
const { pageRows, pagination, setPage, setPageSize } = useClientPagination(filtered)
const totals = computed(() => summarizeCpeLogs(logs.value, today))

const kindOptions = [{ value: '', label: 'Todos los tipos' }, ...CPE_DOCUMENT_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label }))]
const statusOptions = CPE_STATUS_FILTER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))
const statusVariant: Record<CpeLogStatusGroup, 'info' | 'success' | 'error' | 'warning' | 'neutral'> = {
  SIMULATED: 'info',
  ACCEPTED: 'success',
  REJECTED: 'error',
  PENDING: 'warning',
  VOIDED: 'neutral',
}

function deadlineBadge(log: ContabilidadCpeLogDTO): { label: string; variant: 'error' | 'warning' | 'neutral' | 'success' } | null {
  const state = cpeLogDeadlineState(log, today)
  if (state === 'overdue') return { label: 'Vencido', variant: 'error' }
  if (state === 'due-today') return { label: 'Vence hoy', variant: 'warning' }
  if (state === 'settled') return { label: 'Enviado', variant: 'success' }
  return null
}

const columns: DataTableColumn[] = [
  { key: 'createdAt', label: 'Registrado', sortable: true, sortAccessor: (r) => (r as ContabilidadCpeLogDTO).createdAt },
  { key: 'doc', label: 'Comprobante', help: 'Serie y número del comprobante, resumen diario o comunicación de baja.' },
  {
    key: 'status',
    label: 'Estado',
    help: 'Simulado: generado con el simulador, no se envió a SUNAT. Aceptado: con constancia (CDR) de SUNAT u OSE. Rechazado: SUNAT lo rechazó; corrija y vuelva a emitir. Pendiente: aún sin respuesta o sin enviar.',
  },
  {
    key: 'deadline',
    label: 'Plazo de envío',
    help: 'Facturas y notas: 3 días desde el día siguiente a la emisión. Boletas, resumen diario y bajas: hasta el 7.º día. Un comprobante simulado sigue con el plazo corriendo.',
  },
  {
    key: 'response',
    label: 'Respuesta',
    help: 'Código y mensaje de SUNAT / OSE. Con un proveedor real, enlaces a la representación impresa (PDF), el XML firmado y la constancia (CDR).',
  },
  { key: 'actions', label: '', align: 'right' },
]
function openLink(href: string) {
  window.open(href, '_blank', 'noopener,noreferrer')
}
function rowActions(log: ContabilidadCpeLogDTO): ActionItem[] {
  const items: ActionItem[] = []
  if (canRefreshCpeStatus(log)) {
    items.push({
      label: 'Consultar estado',
      icon: 'lucide:refresh-cw',
      onClick: () => void refreshStatus.mutateAsync(log.id).catch(() => undefined),
    })
  }
  for (const link of cpeLogLinks(log)) {
    items.push({ label: `Ver ${link.label}`, icon: link.icon, onClick: () => openLink(link.href) })
  }
  if (log.hasXml !== false) {
    items.push({ label: 'Descargar XML', icon: 'lucide:file-code', onClick: () => void downloadArtifact(log.id, 'xml') })
  }
  if (log.hasCdr !== false) {
    items.push({ label: 'Descargar CDR', icon: 'lucide:file-check', onClick: () => void downloadArtifact(log.id, 'cdr') })
  }
  return filterActions(items)
}

const noteOpen = ref(false)
const summaryOpen = ref(false)
const voidOpen = ref(false)
const manualOpen = ref(false)

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `registro_cpe_${activePeriod.value?.year}${String(activePeriod.value?.month ?? '').padStart(2, '0')}`,
    sheetName: 'Comprobantes electrónicos',
    columns: [
      { header: 'Registrado', key: 'createdAt', width: 18 },
      { header: 'Tipo', key: 'kind', width: 20 },
      { header: 'Comprobante', key: 'ref', width: 20 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Plazo de envío', key: 'deadline', width: 14 },
      { header: 'CDR / respuesta', key: 'response', width: 40 },
    ],
    rows: filtered.value.map((l) => ({
      createdAt: formatDateTime(l.createdAt),
      kind: CPE_DOCUMENT_KIND_LABELS[l.documentKind] ?? 'Otro',
      ref: l.documentRef,
      status: CPE_LOG_STATUS_LABELS[cpeLogStatusGroup(l)],
      deadline: cpeLogDeadline(l) ? fmtDate(cpeLogDeadline(l)) : '',
      response: cpeLogResponse(l),
    })),
  })
}

const pageHelp = [
  { term: 'Plazos', text: 'Facturas y sus notas: 3 días calendario desde el día siguiente a la emisión. Boletas: individual o en resumen diario hasta el 7.º día. Baja de facturas: 7 días; luego, nota de crédito.' },
  { term: 'Regla 2027', text: 'Desde el 01/01/2027 cada nota de crédito o débito modifica un solo comprobante (RS 048-2026 y 143-2026/SUNAT).' },
  { term: 'Simulado', text: 'Comprobante armado por el simulador de pruebas: no se envió a SUNAT y no tiene validez.' },
  { term: 'Pendiente', text: 'El proveedor recibió el comprobante pero SUNAT aún no responde. Use «Consultar estado» en el menú de la fila.' },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Registro de comprobantes electrónicos" :subtitle="`Envíos a SUNAT y sus plazos · ${periodName}`" :help-items="pageHelp">
      <template #actions>
        <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <BaseButton variant="outline" class="flex items-center justify-center gap-2" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <template v-if="canWrite">
            <BaseButton variant="outline" icon="lucide:file-plus" @click="manualOpen = true">Registro manual</BaseButton>
            <BaseButton variant="outline" icon="lucide:ban" :disabled="!activePeriod" @click="voidOpen = true">Comunicar baja</BaseButton>
            <BaseButton
              v-if="providerCapabilities.usesDailySummary"
              variant="outline"
              icon="lucide:layers"
              @click="summaryOpen = true"
            >
              Resumen diario
            </BaseButton>
            <BaseButton variant="primary" icon="lucide:file-diff" :disabled="!activePeriod" @click="noteOpen = true">Emitir nota</BaseButton>
          </template>
        </div>
      </template>
    </PageHeader>

    <BaseAlert v-if="isMock" type="warning" title="Simulado — no se envía a SUNAT">
      El proveedor configurado es el simulador: los comprobantes quedan como «Simulado» y no tienen validez tributaria.
    </BaseAlert>
    <BaseAlert v-else-if="emissionMode === 'REAL_TEST'" type="info" title="Proveedor real en ambiente de pruebas">
      Los envíos van al ambiente de pruebas del proveedor: sin validez ante SUNAT.
    </BaseAlert>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <StatsCard compact title="Comprobantes" :value="String(totals.total)" :loading="isLoading" help="Envíos y registros del periodo.">
        <template #icon><AppIcon icon="lucide:files" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Aceptados" :value="String(totals.accepted)" :loading="isLoading" help="Con constancia de recepción (CDR) de SUNAT u OSE.">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Simulados" :value="String(totals.simulated)" :loading="isLoading" help="Generados con el simulador: no se enviaron a SUNAT.">
        <template #icon><AppIcon icon="lucide:flask-conical" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Pendientes o rechazados" :value="String(totals.pending + totals.rejected)" :subtitle="`${totals.rejected} rechazados`" :loading="isLoading" help="Sin respuesta, sin enviar o rechazados: requieren acción.">
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Fuera de plazo" :value="String(totals.overdue)" :loading="isLoading" help="No aceptados cuya fecha límite de envío ya pasó.">
        <template #icon><AppIcon icon="lucide:alarm-clock" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pageRows" :loading="isLoading" row-key="id" :empty-text="`Sin comprobantes electrónicos en ${periodName}.`">
        <template #toolbar>
          <div class="flex w-full flex-col gap-2 sm:flex-row">
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar serie y número…" />
            </div>
            <div class="w-full min-w-0 sm:w-48">
              <FormSelect v-model="kindFilter" :options="kindOptions" size="sm" />
            </div>
            <div class="w-full min-w-0 sm:w-44">
              <FormSelect v-model="statusFilter" :options="statusOptions" size="sm" />
            </div>
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDateTime((row as ContabilidadCpeLogDTO).createdAt) }}</td>
          <td class="px-4 py-3 text-sm">
            <span class="block font-mono">{{ (row as ContabilidadCpeLogDTO).documentRef }}</span>
            <span class="block text-xs text-gray-400">{{ CPE_DOCUMENT_KIND_LABELS[(row as ContabilidadCpeLogDTO).documentKind] ?? 'Otro' }}</span>
          </td>
          <td class="px-4 py-3">
            <Badge :variant="statusVariant[cpeLogStatusGroup(row as ContabilidadCpeLogDTO)]">
              {{ CPE_LOG_STATUS_LABELS[cpeLogStatusGroup(row as ContabilidadCpeLogDTO)] }}
            </Badge>
          </td>
          <td
            class="px-4 py-3 text-sm whitespace-nowrap"
            :class="cpeLogDeadlineState(row as ContabilidadCpeLogDTO, today) === 'overdue' ? 'font-semibold text-error-600 dark:text-error-500' : ''"
          >
            {{ cpeLogDeadline(row as ContabilidadCpeLogDTO) ? fmtDate(cpeLogDeadline(row as ContabilidadCpeLogDTO)) : '—' }}
            <Badge v-if="deadlineBadge(row as ContabilidadCpeLogDTO)" :variant="deadlineBadge(row as ContabilidadCpeLogDTO)!.variant" class="ml-1">
              {{ deadlineBadge(row as ContabilidadCpeLogDTO)!.label }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-xs text-gray-500 dark:text-gray-400">
            <span class="block">{{ cpeLogResponse(row as ContabilidadCpeLogDTO) || '—' }}</span>
            <span v-if="cpeLogLinks(row as ContabilidadCpeLogDTO).length" class="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <a
                v-for="link in cpeLogLinks(row as ContabilidadCpeLogDTO)"
                :key="link.label"
                :href="link.href"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline dark:text-brand-400"
              >
                <AppIcon :icon="link.icon" :size="12" />
                {{ link.label }}
              </a>
            </span>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="rowActions(row as ContabilidadCpeLogDTO)" />
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination v-bind="pagination" @update:current-page="setPage" @update:page-size="setPageSize" />
      </div>
    </BaseCard>

    <ContabilidadCpeNoteEmitModal v-model:open="noteOpen" :period-id="periodId" />
    <ContabilidadCpeDailySummaryModal v-model:open="summaryOpen" />
    <ContabilidadCpeVoidModal v-model:open="voidOpen" :period-id="periodId" :include-boletas="providerCapabilities.voidsBoletas" />
    <ContabilidadCpeLogFormModal v-model:open="manualOpen" :period-id="periodId" />
  </div>
</template>
