<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  useContabilidadInventoryItems,
  useContabilidadInventoryMovements,
  useContabilidadUpdateInventoryItem,
} from '../composables/useContabilidadInventory'
import InventoryItemFormModal from '../components/InventoryItemFormModal.vue'
import InventoryMovementFormModal from '../components/InventoryMovementFormModal.vue'
import { INVENTORY_STOCK_FILTER_OPTIONS, type ContabilidadInventoryItemDTO } from '../../domain/inventory.types'
import { COST_METHOD_HELP } from '../../domain/inventory-labels'
import { formatInventoryAmount, formatQuantity, formatUnitCost } from '../../domain/inventory-format'

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput, 300)
const statusFilter = ref<'active' | 'all'>('active')
const statusOptions = [
  { value: 'active', label: 'Solo activos' },
  { value: 'all', label: 'Activos e inactivos' },
]
const stockFilter = ref('')
const listParams = computed(() => ({
  search: debouncedSearch.value.trim() || undefined,
  activeOnly: statusFilter.value === 'active' ? 'true' : 'false',
  stockStatus: stockFilter.value || undefined,
}))
const { data, isLoading } = useContabilidadInventoryItems(listParams)
const rows = computed(() => data.value?.items ?? [])

// KPIs (resumen del servidor, sin el filtro de stock)
const summary = computed(() => data.value?.summary)
const totalValue = computed(() => Number(summary.value?.valuedTotal ?? 0))
const belowMin = computed(() => summary.value?.belowMinStock ?? 0)
const outOfStock = computed(() => summary.value?.outOfStock ?? 0)
const monthParams = computed(() => ({ periodId: activePeriod.value?.id, status: 'ACTIVE' }))
const { data: monthMovements, isLoading: loadingMonth } = useContabilidadInventoryMovements(
  monthParams,
  computed(() => Boolean(activePeriod.value?.id)),
)
const monthCount = computed(() => monthMovements.value?.movements.length ?? 0)

// Tabla
const page = ref(1)
const pageSize = ref(20)
watch([listParams, pageSize], () => (page.value = 1))
const paged = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize.value)))

type Row = ContabilidadInventoryItemDTO
const columns = [
  { key: 'item', label: 'Ítem', sortable: true, sortAccessor: (r: unknown) => (r as Row).code },
  { key: 'account', label: 'Cuenta', help: 'Cuenta de existencias (elemento 2) donde se registra el valor del ítem.' },
  {
    key: 'method',
    label: 'Método',
    help: 'Método de costeo de las salidas. El candado indica que ya no se puede cambiar porque el ítem tiene movimientos.',
  },
  {
    key: 'stock',
    label: 'Stock',
    help: 'Cantidad en existencia; debajo, el mínimo configurado. «Bajo mínimo» indica que conviene reponer.',
    align: 'right' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => Number((r as Row).quantityOnHand),
  },
  { key: 'cost', label: 'Costo unit.', align: 'right' as const, help: 'Valor del saldo ÷ cantidad en stock.' },
  {
    key: 'value',
    label: 'Valorizado',
    align: 'right' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => Number((r as Row).valuedBalance),
  },
  { key: 'actions', label: '', align: 'right' as const, card: 'actions' as const },
]

// Modales
const itemModalOpen = ref(false)
const editing = ref<Row | null>(null)
const movementModalOpen = ref(false)
const movementItemId = ref<string | undefined>()

function openNew() {
  editing.value = null
  itemModalOpen.value = true
}
function openEdit(item: Row) {
  editing.value = item
  itemModalOpen.value = true
}
function openMovement(item?: Row) {
  movementItemId.value = item?.id
  movementModalOpen.value = true
}

const updateItem = useContabilidadUpdateInventoryItem()
function rowActions(item: Row): ActionItem[] {
  const items: ActionItem[] = [
    {
      label: 'Ver kárdex',
      icon: 'lucide:scroll-text',
      onClick: () => void router.push({ name: 'contabilidad-inventario-kardex', query: { itemId: item.id } }),
    },
  ]
  if (canWrite.value) {
    if (item.isActive) items.push({ label: 'Registrar movimiento', icon: 'lucide:arrow-left-right', onClick: () => openMovement(item) })
    items.push({ label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(item) })
    items.push({
      label: item.isActive ? 'Desactivar' : 'Activar',
      icon: item.isActive ? 'lucide:circle-off' : 'lucide:circle-check',
      danger: item.isActive,
      separator: true,
      onClick: () => updateItem.mutate({ id: item.id, body: { isActive: !item.isActive } }),
    })
  }
  return items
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
    fileName: 'items-de-inventario.xlsx',
    sheetName: 'Ítems',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Descripción', key: 'description', width: 36 },
      { header: 'Cuenta', key: 'account', width: 12 },
      { header: 'Nombre de la cuenta', key: 'accountName', width: 30 },
      { header: 'Tipo de existencia', key: 'stockType', width: 22 },
      { header: 'Unidad', key: 'unit', width: 9 },
      { header: 'Método', key: 'method', width: 22 },
      { header: 'Stock', key: 'stock', width: 12 },
      { header: 'Stock mínimo', key: 'minStock', width: 12 },
      { header: 'Alerta', key: 'alert', width: 14 },
      { header: 'Costo unitario (S/)', key: 'cost', width: 16 },
      { header: 'Valorizado (S/)', key: 'value', width: 16 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: rows.value.map((i) => ({
      code: i.code,
      description: i.description,
      account: i.accountCode,
      accountName: i.accountName,
      stockType: i.stockTypeLabel,
      unit: i.unit,
      method: i.costMethodLabel || i.costMethod,
      stock: Number(i.quantityOnHand),
      minStock: i.minStock != null ? Number(i.minStock) : '',
      alert: i.belowMinStock ? 'Bajo mínimo' : i.stockStatus === 'OUT' ? 'Sin stock' : '',
      cost: Number(i.avgUnitCost),
      value: Number(i.valuedBalance),
      status: i.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:package"
      title="Ítems de inventario"
      subtitle="Existencias valorizadas de la empresa"
      :help-items="COST_METHOD_HELP"
    >
      <template #actions>
        <BaseButton v-if="canWrite" variant="outline" icon="lucide:arrow-left-right" :disabled="!rows.length" @click="openMovement()">
          Registrar movimiento
        </BaseButton>
        <BaseButton v-if="canWrite" icon="lucide:plus" @click="openNew">Nuevo ítem</BaseButton>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatsCard
        compact
        title="Valor total"
        help="Suma del valor de los ítems listados según su kárdex (stock × costo)."
        :value="formatInventoryAmount(totalValue)"
        :loading="isLoading"
      >
        <template #icon><AppIcon icon="lucide:warehouse" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Ítems" help="Ítems activos (o todos, según el filtro de estado)." :value="String(summary?.total ?? rows.length)" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:package" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Bajo mínimo"
        help="Ítems activos con stock por debajo del mínimo configurado en su ficha (incluye los agotados que tienen mínimo). Los ítems sin stock no admiten salidas hasta que tengan una entrada."
        :value="String(belowMin)"
        :subtitle="`${outOfStock} sin stock`"
        :loading="isLoading"
      >
        <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Movimientos del mes"
        help="Entradas, salidas y ajustes vigentes del periodo activo."
        :value="String(monthCount)"
        :subtitle="activePeriod?.label"
        :loading="loadingMonth && Boolean(activePeriod)"
      >
        <template #icon><AppIcon icon="lucide:arrow-left-right" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="paged" :loading="isLoading" empty-text="Sin ítems registrados." row-key="id">
        <template #toolbar>
          <div class="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
            <SearchInput v-model="searchInput" placeholder="Buscar código o descripción…" class="flex-1 sm:max-w-md" />
            <FormSelect v-model="statusFilter" :options="statusOptions" class="sm:w-48" />
            <FormSelect v-model="stockFilter" :options="[...INVENTORY_STOCK_FILTER_OPTIONS]" class="sm:w-44" />
            <BaseButton variant="outline" size="sm" class="sm:ml-auto" :loading="isExporting" :disabled="!rows.length" @click="exportExcel">
              <ExcelIcon class="h-4 w-4" />
              Exportar
            </BaseButton>
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm">
            <span class="font-medium text-gray-800 dark:text-white/90">{{ (row as Row).code }}</span>
            <span class="block text-gray-500 dark:text-gray-400">{{ (row as Row).description }}</span>
            <Badge v-if="!(row as Row).isActive" variant="neutral" class="mt-1">Inactivo</Badge>
          </td>
          <td class="px-4 py-3 text-sm">
            <span class="tabular-nums">{{ (row as Row).accountCode }}</span>
            <span class="block text-theme-xs text-gray-400 dark:text-gray-500">{{ (row as Row).accountName }}</span>
          </td>
          <td class="px-4 py-3 text-sm">
            <span class="inline-flex items-center gap-1">
              <AppIcon v-if="(row as Row).hasMovements" icon="lucide:lock" :size="13" class="text-gray-400" />
              {{ (row as Row).costMethod === 'PEPS' ? 'PEPS' : 'Promedio' }}
            </span>
          </td>
          <td
            class="px-4 py-3 text-right text-sm tabular-nums"
            :class="(row as Row).stockStatus !== 'OK' || (row as Row).belowMinStock ? 'text-warning-600 dark:text-warning-400' : ''"
          >
            {{ formatQuantity((row as Row).quantityOnHand, (row as Row).unit) }}
            <span v-if="(row as Row).minStock != null" class="block text-theme-xs text-gray-400 dark:text-gray-500">
              mín. {{ formatQuantity((row as Row).minStock!, (row as Row).unit) }}
            </span>
            <Badge v-if="(row as Row).isActive && (row as Row).belowMinStock" variant="warning" class="mt-1">Bajo mínimo</Badge>
          </td>
          <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatUnitCost((row as Row).avgUnitCost) }}</td>
          <td class="px-4 py-3 text-right text-sm font-semibold tabular-nums">{{ formatInventoryAmount((row as Row).valuedBalance) }}</td>
          <td class="px-4 py-3 text-right"><ActionsDropdown :items="rowActions(row as Row)" /></td>
        </template>
      </DataTable>
      <BasePagination
        v-if="rows.length > pageSize"
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total-pages="totalPages"
        :total-items="rows.length"
        show-page-size
        :page-size-options="[20, 50, 100]"
      />
    </BaseCard>

    <InventoryItemFormModal v-model:open="itemModalOpen" :item="editing" />
    <InventoryMovementFormModal
      v-model:open="movementModalOpen"
      :items="rows.filter((i) => i.isActive)"
      :default-date="movementDefaultDate"
      :initial-item-id="movementItemId"
    />
  </div>
</template>
