<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatContabilidadDateTime } from '../../../../presentation/utils/contabilidad-format'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import {
  useContabilidadAuditCount,
  useContabilidadAuditExportLoader,
  useContabilidadAuditLogs,
} from '../composables/useContabilidadAudit'
import ContabilidadAuditDetailModal from '../components/ContabilidadAuditDetailModal.vue'
import { formatAuditSummary, type ContabilidadAuditLogDTO, type ListContabilidadAuditParams } from '../../domain/audit.types'
/**
 * Auditoría contable: paginación y filtros en el servidor (tipo de registro, acción,
 * usuario, fechas y texto), detalle y exportación de todos los eventos filtrados.
 */

const entityTypeFilter = ref('')
const actionFilter = ref('')
const userFilter = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const search = ref('')
const debouncedSearch = useDebouncedRef(search)
const page = ref(1)
const pageSize = ref(20)

const filterParams = computed<ListContabilidadAuditParams>(() => ({
  entityType: entityTypeFilter.value || undefined,
  action: actionFilter.value || undefined,
  userId: userFilter.value || undefined,
  dateFrom: dateFrom.value || undefined,
  dateTo: dateTo.value || undefined,
  search: debouncedSearch.value.trim() || undefined,
}))
watch([filterParams, pageSize], () => (page.value = 1))
const listParams = computed<ListContabilidadAuditParams>(() => ({
  ...filterParams.value,
  page: page.value,
  limit: pageSize.value,
}))

const { data, isFetching, isError, error, refetch } = useContabilidadAuditLogs(listParams)
const pageRows = computed(() => data.value?.logs ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
const actionLabels = computed(() => data.value?.actionLabels ?? {})
const entityTypeLabels = computed(() => data.value?.entityTypeLabels ?? {})

const actionLabel = (code: string) => actionLabels.value[code] ?? 'Otra acción'
const entityLabel = (code: string) => entityTypeLabels.value[code] ?? 'Otro'
const userLabel = (log: ContabilidadAuditLogDTO) => log.userName ?? (log.userId ? 'Usuario eliminado' : 'Sistema')

const entityTypeOptions = computed(() => [
  { value: '', label: 'Todos los registros' },
  ...Object.entries(entityTypeLabels.value).map(([value, label]) => ({ value, label })),
])
const actionOptions = computed(() => [
  { value: '', label: 'Todas las acciones' },
  ...Object.entries(actionLabels.value).map(([value, label]) => ({ value, label })),
])
const userOptions = computed(() => [
  { value: '', label: 'Todos los usuarios' },
  ...(data.value?.users ?? []).map((u) => ({ value: u.id, label: u.name })),
])

// ── KPIs (totales del servidor, empresa activa) ──
const today = toCalendarDateString()
const { data: todayCount, isLoading: loadingToday } = useContabilidadAuditCount(
  computed(() => ({ dateFrom: today, dateTo: today })),
)
const { data: closingCount, isLoading: loadingClosing } = useContabilidadAuditCount(
  computed(() => ({ entityType: 'PERIOD' })),
)
const { data: reversalCount, isLoading: loadingReversal } = useContabilidadAuditCount(
  computed(() => ({ action: 'JOURNAL_REVERSE' })),
)

const columns: DataTableColumn[] = [
  { key: 'createdAt', label: 'Fecha y hora', sortable: true, sortAccessor: (r) => (r as ContabilidadAuditLogDTO).createdAt },
  { key: 'action', label: 'Acción', card: 'title', help: 'Qué se hizo: publicar, reversar, cerrar, reabrir, editar un maestro…' },
  { key: 'entity', label: 'Registro', help: 'Tipo de registro afectado: asiento, periodo, cuenta, centro de costo, tipo de cambio o plantilla.' },
  { key: 'summary', label: 'Detalle' },
  { key: 'user', label: 'Usuario', help: 'Quién hizo el cambio. «Sistema» = operación automática.' },
  { key: 'ruc', label: 'RUC', help: 'Empresa (entidad legal) en la que ocurrió el evento.' },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
]

function actionVariant(action: string): 'success' | 'warning' | 'error' | 'info' | 'neutral' {
  if (action.includes('REVERSE') || action.includes('DELETE') || action.includes('DEACTIVATE')) return 'error'
  if (action.includes('REOPEN')) return 'warning'
  if (action.includes('POST') || action.includes('CLOSE')) return 'success'
  return 'info'
}

// ── Detalle ──
const detailOpen = ref(false)
const selected = ref<ContabilidadAuditLogDTO | null>(null)
function openDetail(log: ContabilidadAuditLogDTO) {
  selected.value = log
  detailOpen.value = true
}

function clearFilters() {
  entityTypeFilter.value = ''
  actionFilter.value = ''
  userFilter.value = ''
  dateFrom.value = ''
  dateTo.value = ''
  search.value = ''
}
const hasFilters = computed(
  () =>
    Boolean(
      entityTypeFilter.value || actionFilter.value || userFilter.value || dateFrom.value || dateTo.value || search.value,
    ),
)

// ── Excel ──
const { isExporting, exportToExcel } = useExcelExport()
const loadAllForExport = useContabilidadAuditExportLoader()
const loadingExport = ref(false)
async function handleExport() {
  loadingExport.value = true
  let rows: ContabilidadAuditLogDTO[] = []
  try {
    rows = await loadAllForExport(filterParams.value)
  } catch (e) {
    void markapAlert.toast.error('No se pudo exportar', getApiErrorMessage(e))
    return
  } finally {
    loadingExport.value = false
  }
  await exportToExcel({
    fileName: `auditoria_contable_${today}`,
    sheetName: 'Auditoría',
    columns: [
      { header: 'Fecha y hora', key: 'createdAt', width: 20 },
      { header: 'Acción', key: 'action', width: 34 },
      { header: 'Registro', key: 'entity', width: 22 },
      { header: 'Detalle', key: 'summary', width: 60 },
      { header: 'Usuario', key: 'user', width: 24 },
      { header: 'RUC', key: 'ruc', width: 14 },
    ],
    rows: rows.map((l) => ({
      createdAt: formatContabilidadDateTime(l.createdAt),
      action: actionLabel(l.action),
      entity: entityLabel(l.entityType),
      summary: l.summary ? formatAuditSummary(l.summary) : '',
      user: userLabel(l),
      ruc: l.legalEntityRuc ?? '',
    })),
  })
}

const asLog = (r: unknown) => r as ContabilidadAuditLogDTO
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Auditoría contable"
      subtitle="Quién cambió qué y cuándo"
      help="Registro inalterable de publicaciones, reversiones, cierres y reaperturas de periodo, y cambios en cuentas, empresas, centros de costo, tipos de cambio y plantillas."
    >
      <template #actions>
        <BaseButton
          variant="outline"
          class="flex-1 justify-center sm:flex-none"
          :loading="isExporting || loadingExport"
          :disabled="!total"
          @click="handleExport"
        >
          <ExcelIcon class="h-5 w-5" />
          Exportar
        </BaseButton>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard
        compact
        title="Eventos"
        :value="Number(total).toLocaleString('es-PE')"
        subtitle="con los filtros"
        help="Eventos que cumplen los filtros (todas las páginas)."
        :loading="isFetching && !data"
      >
        <template #icon><AppIcon icon="lucide:list-checks" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Hoy"
        :value="Number(todayCount ?? 0).toLocaleString('es-PE')"
        help="Eventos registrados hoy (hora de Lima) en la empresa activa."
        :loading="loadingToday"
      >
        <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Periodos"
        :value="Number(closingCount ?? 0).toLocaleString('es-PE')"
        help="Cierres, reaperturas y creación de periodos de la empresa activa. Toda reapertura guarda su motivo."
        :loading="loadingClosing"
      >
        <template #icon><AppIcon icon="lucide:lock" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Reversiones"
        :value="Number(reversalCount ?? 0).toLocaleString('es-PE')"
        help="Asientos publicados que se anularon con un asiento espejo (empresa activa)."
        :loading="loadingReversal"
      >
        <template #icon><AppIcon icon="lucide:undo-2" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable
          :columns="columns"
          :data="pageRows"
          row-key="id"
          :loading="isFetching"
          empty-text="No hay eventos con estos filtros."
        >
          <template #toolbar>
            <div class="flex w-full flex-col gap-3">
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div class="min-w-0 flex-1">
                  <SearchInput v-model="search" placeholder="Buscar en el detalle..." />
                </div>
                <BaseButton v-if="hasFilters" variant="ghost" size="sm" icon="lucide:x" @click="clearFilters">
                  Limpiar filtros
                </BaseButton>
              </div>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <FormSelect v-model="entityTypeFilter" :options="entityTypeOptions" placeholder="Todos los registros" />
                <FormSelect v-model="actionFilter" :options="actionOptions" placeholder="Todas las acciones" />
                <FormSelect v-model="userFilter" :options="userOptions" placeholder="Todos los usuarios" />
                <FormInput v-model="dateFrom" type="date" aria-label="Desde" placeholder="Desde" />
                <FormInput v-model="dateTo" type="date" aria-label="Hasta" placeholder="Hasta" />
              </div>
            </div>
          </template>
          <template #row="{ row }">
            <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
              {{ formatContabilidadDateTime(asLog(row).createdAt) }}
            </td>
            <td class="px-4 py-3">
              <Badge :variant="actionVariant(asLog(row).action)">{{ actionLabel(asLog(row).action) }}</Badge>
            </td>
            <td class="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{{ entityLabel(asLog(row).entityType) }}</td>
            <td class="max-w-md px-4 py-3 text-sm text-gray-800 dark:text-white/90">{{ formatAuditSummary(asLog(row).summary) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{{ userLabel(asLog(row)) }}</td>
            <td class="px-4 py-3 font-mono text-sm text-gray-600 dark:text-gray-300">{{ asLog(row).legalEntityRuc ?? '—' }}</td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown
                :items="[{ label: 'Ver detalle', icon: 'lucide:eye', onClick: () => openDetail(asLog(row)) }]"
              />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination
            :current-page="page"
            :total-pages="totalPages"
            :total-items="total"
            :page-size="pageSize"
            :has-prev-page="page > 1"
            :has-next-page="page < totalPages"
            show-page-size
            :page-size-options="[10, 20, 50, 100]"
            @update:current-page="page = $event"
            @update:page-size="pageSize = $event"
          />
        </div>
      </template>
    </BaseCard>

    <ContabilidadAuditDetailModal
      v-model:open="detailOpen"
      :log="selected"
      :action-labels="actionLabels"
      :entity-type-labels="entityTypeLabels"
    />
  </div>
</template>
