<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatContabilidadDate, periodName } from '../../../../presentation/utils/contabilidad-format'
import {
  useContabilidadDeleteJournal,
  useContabilidadJournalList,
  useContabilidadPostJournal,
} from '../composables/useContabilidadJournal'
import {
  CONTABILIDAD_JOURNAL_ENTRY_KIND_FILTER_OPTIONS,
  type ContabilidadJournalEntryListItemDTO,
} from '../../domain/journal.types'
import { formatPen, journalStatusVariant, roundPen } from '../../domain/journal.utils'
import { ASIENTO_HELP, entryKindLabel, journalStatusLabel, sourceTypeLabel } from '../labels'
import ContabilidadAsientoFormModal from '../components/ContabilidadAsientoFormModal.vue'

type Row = ContabilidadJournalEntryListItemDTO

const { canWrite, canAdmin, filterActions } = useApplicationAccess('contabilidad')
const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput, 300)
const statusFilter = ref('')
const kindFilter = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const page = ref(1)
const pageSize = ref(20)
const showQuick = ref(false)

const statusOptions = [
  { value: '', label: 'Todos los estados' },
  { value: 'DRAFT', label: 'Borrador' },
  { value: 'POSTED', label: 'Publicado' },
  { value: 'REVERSED', label: 'Revertido' },
]

const listParams = computed(() => ({
  periodId: activePeriod.value?.id,
  status: statusFilter.value || undefined,
  entryKind: kindFilter.value || undefined,
  dateFrom: dateFrom.value || undefined,
  dateTo: dateTo.value || undefined,
  search: debouncedSearch.value.trim() || undefined,
}))
const hasPeriod = computed(() => Boolean(activePeriod.value))

const { data, isLoading, isFetching, isError, error, refetch } = useContabilidadJournalList(listParams, hasPeriod)
const rows = computed<Row[]>(() => data.value?.entries ?? [])
watch(listParams, () => (page.value = 1))

const pagedRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize.value)))

const stats = computed(() => {
  const list = rows.value
  const posted = list.filter((r) => r.status === 'POSTED' || r.status === 'REVERSED')
  return {
    posted: list.filter((r) => r.status === 'POSTED').length,
    drafts: list.filter((r) => r.status === 'DRAFT').length,
    reversed: list.filter((r) => r.status === 'REVERSED').length,
    totalDebit: roundPen(posted.reduce((s, r) => s + Number(r.totalDebit || 0), 0)),
  }
})

const columns = [
  { key: 'entryNumber', label: 'N°', sortable: true, sortAccessor: (r: unknown) => (r as Row).entryNumber, help: ASIENTO_HELP.number },
  { key: 'entryDate', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as Row).entryDate },
  { key: 'description', label: 'Glosa', card: 'title' as const },
  { key: 'entryKind', label: 'Clase', help: ASIENTO_HELP.entryKind },
  { key: 'totalDebit', label: 'Debe', align: 'right' as const, sortable: true, sortAccessor: (r: unknown) => Number((r as Row).totalDebit) },
  { key: 'totalCredit', label: 'Haber', align: 'right' as const },
  { key: 'status', label: 'Estado', help: ASIENTO_HELP.status },
  { key: 'actions', label: '', align: 'right' as const },
]

const { mutate: deleteDraft } = useContabilidadDeleteJournal()
const { mutate: postJournal } = useContabilidadPostJournal()

function goNew() {
  void router.push({ name: 'contabilidad-asientos-nuevo' })
}
function goDetail(row: Row) {
  void router.push({ name: 'contabilidad-asiento-detalle', params: { id: row.id } })
}

async function confirmDelete(row: Row) {
  const ok = await markapAlert.confirmDanger({
    title: 'Eliminar borrador',
    text: `¿Eliminar el borrador «${row.description}»? No se puede deshacer.`,
    confirmText: 'Eliminar',
  })
  if (ok) deleteDraft(row.id)
}

async function confirmPost(row: Row) {
  if (Math.abs(Number(row.totalDebit) - Number(row.totalCredit)) >= 0.005 || Number(row.totalDebit) <= 0) {
    void markapAlert.toast.warning('El asiento no cuadra', 'Ábralo y revise sus líneas antes de publicarlo.')
    return
  }
  const ok = await markapAlert.confirm({
    title: 'Publicar asiento',
    text: 'Se le asignará el siguiente número del libro diario y ya no podrá editarse.',
    confirmText: 'Publicar',
  })
  if (ok) postJournal(row.id)
}

function actionsFor(row: Row): ActionItem[] {
  const items: ActionItem[] = [{ label: 'Ver detalle', icon: 'lucide:eye', onClick: () => goDetail(row) }]
  if (row.status === 'DRAFT') {
    if (canWrite.value) {
      items.push({
        label: 'Editar',
        icon: 'lucide:pencil',
        onClick: () => void router.push({ name: 'contabilidad-asiento-editar', params: { id: row.id } }),
      })
      items.push({ label: 'Publicar', icon: 'lucide:check', onClick: () => void confirmPost(row) })
    }
    if (canAdmin.value)
      items.push({ label: 'Eliminar', icon: 'lucide:trash-2', danger: true, separator: true, onClick: () => void confirmDelete(row) })
  } else if (row.status === 'POSTED' && !row.sourceType && row.entryKind !== 'REVERSION' && canWrite.value) {
    items.push({ label: 'Revertir…', icon: 'lucide:undo-2', separator: true, onClick: () => goDetail(row) })
  }
  return filterActions(items)
}

const { isExporting, exportToExcel } = useExcelExport()

async function handleExport() {
  const period = activePeriod.value
  await exportToExcel({
    fileName: `libro_diario_${period ? `${period.year}_${String(period.month).padStart(2, '0')}` : 'asientos'}`,
    sheetName: 'Libro diario',
    columns: [
      { header: 'N°', key: 'number', width: 10 },
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Glosa', key: 'description', width: 48 },
      { header: 'Clase', key: 'kind', width: 18 },
      { header: 'Origen', key: 'source', width: 24 },
      { header: 'Debe (S/)', key: 'debit', width: 14 },
      { header: 'Haber (S/)', key: 'credit', width: 14 },
      { header: 'Líneas', key: 'lines', width: 8 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: rows.value.map((r) => ({
      number: r.status === 'DRAFT' ? 'Borrador' : r.entryNumber,
      date: formatContabilidadDate(r.entryDate),
      description: r.description,
      kind: entryKindLabel(r.entryKind, data.value?.entryKindLabels),
      source: sourceTypeLabel(r.sourceType, data.value?.sourceTypeLabels),
      debit: Number(r.totalDebit),
      credit: Number(r.totalCredit),
      lines: r.lineCount,
      status: journalStatusLabel(r.status, data.value?.statusLabels),
    })),
  })
}

const periodTitle = computed(() =>
  activePeriod.value ? activePeriod.value.label || periodName(activePeriod.value.year, activePeriod.value.month) : '',
)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Libro diario"
      :subtitle="periodTitle ? `Asientos de ${periodTitle}` : 'Asientos del periodo activo'"
      :help-items="ASIENTO_HELP.page"
    >
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" :disabled="!rows.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="outline" icon="lucide:zap" :disabled="!activePeriod" @click="showQuick = true">
            Registro rápido
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" class="col-span-2" :disabled="!activePeriod" @click="goNew">
            Nuevo asiento
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning" title="Sin periodo activo">
      Elija el periodo en la barra superior (Cambiar en configuración) para ver y registrar asientos.
    </BaseAlert>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Publicados" :value="String(stats.posted)" :loading="isLoading" help="Asientos registrados en el libro diario con número correlativo (según los filtros).">
        <template #icon><AppIcon icon="lucide:book-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Borradores" :value="String(stats.drafts)" :loading="isLoading" help="Asientos guardados sin publicar: no suman en reportes hasta que se publiquen.">
        <template #icon><AppIcon icon="lucide:file-pen-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Total Debe" :value="formatPen(stats.totalDebit)" :loading="isLoading" help="Suma del Debe de los asientos publicados y revertidos que se muestran (los borradores no cuentan).">
        <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Revertidos" :value="String(stats.reversed)" :loading="isLoading" help="Asientos anulados con un asiento espejo de reversión.">
        <template #icon><AppIcon icon="lucide:undo-2" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable
          :columns="columns"
          :data="pagedRows"
          :loading="isLoading || (isFetching && !rows.length)"
          empty-text="No hay asientos con estos filtros."
          row-key="id"
        >
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por glosa o número…" />
            </div>
            <div class="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap lg:flex-nowrap">
              <FormSelect v-model="statusFilter" class="sm:w-[170px]" :options="statusOptions" />
              <FormSelect v-model="kindFilter" class="sm:w-[190px]" :options="CONTABILIDAD_JOURNAL_ENTRY_KIND_FILTER_OPTIONS" />
              <FormInput v-model="dateFrom" type="date" class="sm:w-[155px]" aria-label="Desde" title="Desde" />
              <FormInput v-model="dateTo" type="date" class="sm:w-[155px]" aria-label="Hasta" title="Hasta" />
            </div>
          </template>
          <template #row="{ row }">
            <td class="whitespace-nowrap px-4 py-3 text-sm font-semibold tabular-nums">
              <button type="button" class="text-brand-500 hover:underline dark:text-brand-400" @click="goDetail(row as Row)">
                {{ (row as Row).status === 'DRAFT' ? 'Borrador' : (row as Row).entryNumber }}
              </button>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatContabilidadDate((row as Row).entryDate) }}</td>
            <td class="max-w-md px-4 py-3 text-sm text-gray-800 dark:text-white/90">
              {{ (row as Row).description }}
              <span v-if="(row as Row).sourceType" class="block text-xs text-gray-400 dark:text-gray-500">
                {{ sourceTypeLabel((row as Row).sourceType, data?.sourceTypeLabels) }}
              </span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">{{ entryKindLabel((row as Row).entryKind, data?.entryKindLabels) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">{{ formatPen((row as Row).totalDebit) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">{{ formatPen((row as Row).totalCredit) }}</td>
            <td class="px-4 py-3">
              <Badge :variant="journalStatusVariant((row as Row).status)">
                {{ journalStatusLabel((row as Row).status, data?.statusLabels) }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="actionsFor(row as Row)" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination
            :current-page="page"
            :total-pages="totalPages"
            :total-items="rows.length"
            :page-size="pageSize"
            show-page-size
            :page-size-options="[10, 20, 50, 100]"
            @update:current-page="page = $event"
            @update:page-size="(s) => { pageSize = s; page = 1 }"
          />
        </div>
      </template>
    </BaseCard>

    <ContabilidadAsientoFormModal v-model:open="showQuick" @saved="(e) => goDetail(e)" />
  </div>
</template>
