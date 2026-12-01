<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { formatShortDate } from '@shared/utils/formatters'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  useContabilidadInventoryItems,
  useContabilidadInventoryMovements,
} from '../composables/useContabilidadInventory'
import InventoryMovementFormModal from '../components/InventoryMovementFormModal.vue'
import InventoryAnnulModal from '../components/InventoryAnnulModal.vue'
import {
  INVENTORY_DOCUMENT_TYPE_LABELS,
  INVENTORY_REASON_LABELS,
  type ContabilidadInventoryMovementDTO,
} from '../../domain/inventory.types'
import { ANNUL_HELP, MOVEMENT_TYPE_HELP, REASON_HELP } from '../../domain/inventory-labels'
import {
  annullableMovementIds,
  documentLabel,
  formatInventoryAmount,
  formatQuantity,
  formatUnitCost,
} from '../../domain/inventory-format'

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()

// Filtros
const typeFilter = ref('')
const reasonFilter = ref('')
const statusFilter = ref('')
const search = ref('')
const typeOptions = [
  { value: '', label: 'Entradas y salidas' },
  { value: 'IN', label: 'Solo entradas' },
  { value: 'OUT', label: 'Solo salidas' },
  { value: 'ADJUST', label: 'Solo ajustes' },
]
const reasonOptions = [
  { value: '', label: 'Todos los motivos' },
  ...Object.entries(INVENTORY_REASON_LABELS).map(([value, label]) => ({ value, label })),
]
const statusOptions = [
  { value: '', label: 'Vigentes y anulados' },
  { value: 'ACTIVE', label: 'Vigentes' },
  { value: 'ANNULLED', label: 'Anulados' },
]

const listParams = computed(() => ({
  periodId: activePeriod.value?.id,
  movementType: typeFilter.value || undefined,
  reason: reasonFilter.value || undefined,
  status: statusFilter.value || undefined,
}))
const { data, isLoading, isError } = useContabilidadInventoryMovements(
  listParams,
  computed(() => Boolean(activePeriod.value?.id)),
)
const movements = computed(() => data.value?.movements ?? [])
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return movements.value
  return movements.value.filter(
    (m) =>
      m.itemCode.toLowerCase().includes(q) ||
      m.itemDescription.toLowerCase().includes(q) ||
      documentLabel(m.documentSeries, m.documentNumber).toLowerCase().includes(q),
  )
})

// Movimientos del periodo (sin filtros) para saber cuál es el último vigente de cada ítem.
const allParams = computed(() => ({ periodId: activePeriod.value?.id }))
const { data: allData } = useContabilidadInventoryMovements(allParams, computed(() => Boolean(activePeriod.value?.id)))
const annullable = computed(() => annullableMovementIds(allData.value?.movements ?? []))

const { data: itemsData } = useContabilidadInventoryItems(computed(() => ({ activeOnly: 'true' })))
const items = computed(() => itemsData.value?.items ?? [])
const unitByItem = computed(() => new Map(items.value.map((i) => [i.id, i.unit])))

// KPIs
const active = computed(() => movements.value.filter((m) => m.status === 'ACTIVE'))
const inValue = computed(() => active.value.filter((m) => m.direction === 'IN').reduce((s, m) => s + Number(m.totalAmount), 0))
const outValue = computed(() => active.value.filter((m) => m.direction === 'OUT').reduce((s, m) => s + Number(m.totalAmount), 0))
const annulledCount = computed(() => movements.value.filter((m) => m.status !== 'ACTIVE').length)

// Tabla
const page = ref(1)
const pageSize = ref(20)
watch([listParams, search, pageSize], () => (page.value = 1))
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))

type Row = ContabilidadInventoryMovementDTO
const columns = [
  { key: 'item', label: 'Ítem', sortable: true, sortAccessor: (r: unknown) => (r as Row).itemCode },
  { key: 'date', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as Row).movementDate },
  { key: 'reason', label: 'Motivo', help: REASON_HELP },
  { key: 'document', label: 'Comprobante', help: 'Tipo (tabla 10), serie y número del documento que sustenta el movimiento.' },
  { key: 'qty', label: 'Cantidad', align: 'right' as const },
  { key: 'cost', label: 'Costo unit.', align: 'right' as const, help: 'En las salidas es el costo que asignó el método (promedio o PEPS).' },
  { key: 'amount', label: 'Importe', align: 'right' as const },
  { key: 'status', label: 'Estado', help: ANNUL_HELP },
  { key: 'actions', label: '', align: 'right' as const, card: 'actions' as const },
]

function documentText(m: Row) {
  const doc = documentLabel(m.documentSeries, m.documentNumber)
  if (!m.documentType) return doc
  const type = INVENTORY_DOCUMENT_TYPE_LABELS[m.documentType] ?? m.documentType
  return doc === '—' ? type : `${type} ${doc}`
}

// Modales y acciones
const movementModalOpen = ref(false)
const annulOpen = ref(false)
const annulTarget = ref<Row | null>(null)

function goJournal(id: string | null) {
  if (id) void router.push({ name: 'contabilidad-asiento-detalle', params: { id } })
}
function rowActions(m: Row): ActionItem[] {
  const out: ActionItem[] = []
  if (m.journalEntryId) out.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => goJournal(m.journalEntryId) })
  if (m.reversalJournalEntryId)
    out.push({ label: 'Ver asiento de anulación', icon: 'lucide:undo-2', onClick: () => goJournal(m.reversalJournalEntryId) })
  out.push({
    label: 'Ver kárdex del ítem',
    icon: 'lucide:scroll-text',
    onClick: () => void router.push({ name: 'contabilidad-inventario-kardex', query: { itemId: m.itemId } }),
  })
  if (canWrite.value && m.status === 'ACTIVE' && annullable.value.has(m.id)) {
    out.push({
      label: 'Anular',
      icon: 'lucide:ban',
      danger: true,
      separator: true,
      onClick: () => {
        annulTarget.value = m
        annulOpen.value = true
      },
    })
  }
  return out
}

const movementDefaultDate = computed(() => {
  const p = activePeriod.value
  if (!p) return ''
  const today = new Date()
  if (today.getFullYear() === p.year && today.getMonth() + 1 === p.month) return ''
  return `${p.year}-${String(p.month).padStart(2, '0')}-01`
})

// Exportar
const { isExporting, exportToExcel } = useExcelExport()
function exportExcel() {
  void exportToExcel({
    fileName: `movimientos-inventario-${(activePeriod.value?.label ?? '').toLowerCase().replace(/\s+/g, '-')}.xlsx`,
    sheetName: 'Movimientos',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Ítem', key: 'item', width: 32 },
      { header: 'Tipo', key: 'type', width: 10 },
      { header: 'Motivo', key: 'reason', width: 28 },
      { header: 'Tipo de operación (tabla 12)', key: 'operation', width: 30 },
      { header: 'Comprobante', key: 'document', width: 24 },
      { header: 'Cantidad', key: 'qty', width: 12 },
      { header: 'Costo unitario (S/)', key: 'cost', width: 16 },
      { header: 'Importe (S/)', key: 'amount', width: 14 },
      { header: 'Estado', key: 'status', width: 10 },
      { header: 'Motivo de anulación', key: 'annul', width: 30 },
    ],
    rows: filtered.value.map((m) => ({
      date: formatShortDate(m.movementDate),
      code: m.itemCode,
      item: m.itemDescription,
      type: m.direction === 'IN' ? 'Entrada' : 'Salida',
      reason: m.reasonLabel,
      operation: `${m.operationType} — ${m.operationTypeLabel}`,
      document: documentText(m),
      qty: Number(m.quantity),
      cost: Number(m.unitCost),
      amount: Number(m.totalAmount),
      status: m.statusLabel,
      annul: m.annulReason ?? '',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:arrow-left-right"
      title="Movimientos de inventario"
      :subtitle="activePeriod ? `Entradas, salidas y ajustes · ${activePeriod.label}` : 'Entradas, salidas y ajustes'"
      :help-items="[...MOVEMENT_TYPE_HELP, { term: 'Anulación', text: ANNUL_HELP }]"
    >
      <template #actions>
        <BaseButton v-if="canWrite" icon="lucide:plus" :disabled="!activePeriod || !items.length" @click="movementModalOpen = true">
          Registrar movimiento
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Elija un periodo en la barra de contexto contable.</BaseAlert>
    <BaseAlert v-if="isError" type="error">No se pudieron cargar los movimientos.</BaseAlert>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatsCard compact title="Entradas" help="Valor de las entradas vigentes del periodo (con los filtros aplicados)." :value="formatInventoryAmount(inValue)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-down-to-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Salidas" help="Costo de las salidas vigentes del periodo, según el método de cada ítem." :value="formatInventoryAmount(outValue)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-up-from-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Movimientos" help="Movimientos vigentes listados." :value="String(active.length)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:list" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Anulados" help="Movimientos anulados del periodo; su asiento quedó revertido." :value="String(annulledCount)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:ban" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="paged" :loading="isLoading" row-key="id" empty-text="Sin movimientos en el periodo.">
        <template #toolbar>
          <div class="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
            <SearchInput v-model="search" placeholder="Buscar ítem o comprobante…" class="sm:col-span-2 lg:max-w-xs lg:flex-1" />
            <FormSelect v-model="typeFilter" :options="typeOptions" class="lg:w-44" />
            <FormSelect v-model="reasonFilter" :options="reasonOptions" class="lg:w-52" />
            <FormSelect v-model="statusFilter" :options="statusOptions" class="lg:w-44" />
            <BaseButton variant="outline" size="sm" class="lg:ml-auto" :loading="isExporting" :disabled="!filtered.length" @click="exportExcel">
              <ExcelIcon class="h-4 w-4" />
              Exportar
            </BaseButton>
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm">
            <span class="font-medium text-gray-800 dark:text-white/90">{{ (row as Row).itemCode }}</span>
            <span class="block text-gray-500 dark:text-gray-400">{{ (row as Row).itemDescription }}</span>
          </td>
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatShortDate((row as Row).movementDate) }}</td>
          <td class="px-4 py-3 text-sm">
            <span class="inline-flex items-center gap-1.5">
              <AppIcon
                :icon="(row as Row).direction === 'IN' ? 'lucide:arrow-down-to-line' : 'lucide:arrow-up-from-line'"
                :size="14"
                :class="(row as Row).direction === 'IN' ? 'text-success-600' : 'text-warning-600'"
              />
              {{ (row as Row).reasonLabel }}
            </span>
            <span class="block text-theme-xs text-gray-400 dark:text-gray-500">
              Tabla 12: {{ (row as Row).operationType }}
            </span>
          </td>
          <td class="px-4 py-3 text-sm">{{ documentText(row as Row) }}</td>
          <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">
            {{ (row as Row).direction === 'OUT' ? '−' : '' }}{{ formatQuantity((row as Row).quantity, unitByItem.get((row as Row).itemId)) }}
          </td>
          <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatUnitCost((row as Row).unitCost) }}</td>
          <td class="px-4 py-3 text-right text-sm font-medium tabular-nums">{{ formatInventoryAmount((row as Row).totalAmount) }}</td>
          <td class="px-4 py-3 text-sm">
            <Badge :variant="(row as Row).status === 'ACTIVE' ? 'success' : 'error'">{{ (row as Row).statusLabel }}</Badge>
            <span v-if="(row as Row).annulReason" class="mt-1 block max-w-[14rem] text-theme-xs whitespace-normal text-gray-500 dark:text-gray-400">
              {{ (row as Row).annulReason }}
            </span>
          </td>
          <td class="px-4 py-3 text-right"><ActionsDropdown :items="rowActions(row as Row)" /></td>
        </template>
      </DataTable>
      <BasePagination
        v-if="filtered.length > pageSize"
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total-pages="totalPages"
        :total-items="filtered.length"
        show-page-size
        :page-size-options="[20, 50, 100]"
      />
    </BaseCard>

    <InventoryMovementFormModal v-model:open="movementModalOpen" :items="items" :default-date="movementDefaultDate" />
    <InventoryAnnulModal v-model:open="annulOpen" :movement="annulTarget" />
  </div>
</template>
