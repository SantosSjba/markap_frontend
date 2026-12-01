<script setup lang="ts">
import { produccionInventoryRepositoryKey } from '../../application/ports/inventory.port'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { useService } from '@shared/presentation/di/services'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionMaterialCategoryOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import {
  useMaterialMutations,
  useProduccionInventoryStats,
  useProduccionMaterialsList,
} from '../composables/useProduccionInventory'
import { formatQty } from '../labels'
import type { ListMaterialsParams, ProduccionMaterial } from '../../domain/inventory.types'
import ProduccionMaterialFormModal from '../components/ProduccionMaterialFormModal.vue'
import ProduccionMaterialDetailModal from '../components/ProduccionMaterialDetailModal.vue'
import ProduccionMovementFormModal from '../components/ProduccionMovementFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const { options: categoryOptions } = useProduccionMaterialCategoryOptions()
const { remove } = useMaterialMutations()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const categoryFilter = ref('')
const lowStockOnly = ref(false)
const page = ref(1)
const limit = ref(10)

const listParams = computed<ListMaterialsParams>(() => ({
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  category: categoryFilter.value || undefined,
  lowStockOnly: lowStockOnly.value || undefined,
}))
watch([debouncedSearch, categoryFilter, lowStockOnly], () => {
  page.value = 1
})

const { data: result, isFetching, isError, error, refetch } = useProduccionMaterialsList(listParams)
const { data: stats, isPending: loadingStats, isError: statsError } = useProduccionInventoryStats()
/** Si `/stats` falla las tarjetas muestran «—» (nunca 0) y un aviso */
const statsHint = (ok?: string) => (statsError.value ? 'No se pudo cargar' : ok)

const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)
const activeFilterCount = computed(() => (categoryFilter.value ? 1 : 0) + (lowStockOnly.value ? 1 : 0))
function clearFilters() {
  categoryFilter.value = ''
  lowStockOnly.value = false
}

const columns = [
  { key: 'name', label: 'Material', align: 'left' as const },
  { key: 'category', label: 'Categoría', align: 'left' as const },
  { key: 'unit', label: 'Unidad', align: 'left' as const },
  { key: 'currentStock', label: 'Stock', align: 'right' as const, help: 'Cantidad que hay en el almacén según los movimientos registrados.' },
  { key: 'committed', label: 'Comprometido', align: 'right' as const, help: 'Cantidad que las OT en curso todavía necesitan y no han consumido.' },
  { key: 'available', label: 'Disponible', align: 'right' as const, help: 'Stock menos comprometido. Si sale en rojo, falta material o está bajo el mínimo.' },
  { key: 'minStockQty', label: 'Mínimo', align: 'right' as const, help: 'Cantidad mínima deseada; por debajo, el material cuenta como «Bajo mínimo».' },
  { key: 'avgUnitCost', label: 'Costo prom.', align: 'right' as const, help: 'Costo por unidad promediado entre todas las compras recibidas.' },
  { key: 'value', label: 'Valor', align: 'right' as const, help: 'Stock × costo promedio: lo que vale hoy ese material en el almacén.' },
  { key: 'actions', label: '', align: 'right' as const },
]

const paginationProps = computed(() => {
  const totalPages = Math.max(1, Math.ceil(total.value / limit.value))
  return {
    currentPage: page.value,
    totalPages,
    totalItems: total.value,
    pageSize: limit.value,
    hasPrevPage: page.value > 1,
    hasNextPage: page.value < totalPages,
  }
})
const onSize = (s: number) => {
  limit.value = s
  page.value = 1
}

const isShort = (m: ProduccionMaterial) => m.available < 0 || m.available < m.minStockQty

// Modales
const showForm = ref(false)
const editing = ref<ProduccionMaterial | null>(null)
const detail = ref<ProduccionMaterial | null>(null)
const showDetail = computed({
  get: () => detail.value !== null,
  set: (v) => {
    if (!v) detail.value = null
  },
})
const showAdjust = ref(false)
const adjustMaterialId = ref('')

function openNew() {
  editing.value = null
  showForm.value = true
}
function openEdit(m: ProduccionMaterial) {
  editing.value = m
  showForm.value = true
}
function openAdjust(m?: ProduccionMaterial) {
  adjustMaterialId.value = m?.id ?? ''
  showAdjust.value = true
}
async function confirmDelete(m: ProduccionMaterial) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar material?',
    text: `${m.code} — ${m.name}`,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(m.id)
  } catch {
    void 0
  }
}
const getActions = (m: ProduccionMaterial) => [
  { label: 'Ver detalle y kardex', icon: 'lucide:eye', onClick: () => (detail.value = m) },
  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(m) },
  { label: 'Ajustar stock', icon: 'lucide:scale', onClick: () => openAdjust(m) },
  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => confirmDelete(m) },
]

const inventoryRepo = useService(produccionInventoryRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((page, limit) => inventoryRepo.listMaterials({ ...listParams.value, page, limit }))
  await exportToExcel({
    fileName: `produccion_materiales_${toCalendarDateString()}`,
    sheetName: 'Materiales',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Nombre', key: 'name', width: 32 },
      { header: 'Categoría', key: 'category', width: 16 },
      { header: 'Unidad', key: 'unit', width: 10 },
      { header: 'Stock', key: 'currentStock', width: 12 },
      { header: 'Comprometido', key: 'committed', width: 14 },
      { header: 'Disponible', key: 'available', width: 12 },
      { header: 'Mínimo', key: 'minStockQty', width: 10 },
      { header: `Costo prom. (${baseCurrency.value})`, key: 'avgUnitCost', width: 16 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: all.map((m) => ({
      code: m.code,
      name: m.name,
      category: m.category,
      unit: m.unit,
      currentStock: m.currentStock,
      committed: m.committed,
      available: m.available,
      minStockQty: m.minStockQty,
      avgUnitCost: m.avgUnitCost,
      status: m.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Materiales" subtitle="Insumos de producción con stock, comprometido en OT y costo promedio.">
      <template #actions>
        <div class="flex flex-wrap gap-2 w-full sm:w-auto">
          <BaseButton
            variant="outline"
            class="flex items-center gap-2 flex-1 sm:flex-none justify-center"
            :loading="isExporting"
            title="Exportar a Excel"
            @click="handleExport"
          >
            <ExcelIcon class="w-5 h-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="outline" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="openAdjust()">
            <AppIcon icon="lucide:scale" :size="18" />
            Ajuste de inventario
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="openNew">
            <AppIcon icon="lucide:plus" :size="18" />
            Nuevo material
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Materiales activos" help="Materiales marcados como activos en su ficha." :value="stats ? String(stats.active) : '—'" :subtitle="statsHint(stats ? `de ${stats.totalMaterials}` : undefined)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:package" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Bajo mínimo" help="Materiales activos con mínimo definido cuyo stock está por debajo de ese mínimo." :value="stats ? String(stats.belowMin) : '—'" :subtitle="statsHint()" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:alert-triangle" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Valor de inventario" help="Suma de stock × costo promedio de todos los materiales, en moneda base." :value="stats ? format(stats.inventoryValue) : '—'" :subtitle="statsHint('a costo promedio')" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Comprometido en OT" help="Cuántos materiales tienen cantidad reservada por OT en curso que aún no se consume." :value="stats ? String(stats.committedMaterials) : '—'" :subtitle="statsHint('materiales reservados')" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:hammer" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <LoadingState v-if="isFetching && !result" />
      <div v-else-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable empty-text="No hay materiales con estos filtros." :columns="columns" :data="rows" row-key="id" :loading="isFetching">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por código o nombre…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.materiales.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <FormSelect
                  :model-value="categoryFilter"
                  label="Categoría"
                  :options="[{ value: '', label: 'Todas las categorías' }, ...categoryOptions]"
                  @update:model-value="categoryFilter = ($event as string | null) ?? ''"
                />
                <FormCheckbox v-model="lowStockOnly" label="Solo bajo mínimo" class="pb-2" help="Muestra solo los materiales cuyo stock está por debajo del mínimo." />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="text-left" @click="detail = row as ProduccionMaterial">
                <span class="block font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ (row as ProduccionMaterial).name }}</span>
                <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as ProduccionMaterial).code }}</span>
              </button>
            </td>
            <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as ProduccionMaterial).category }}</td>
            <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as ProduccionMaterial).unit }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionMaterial).currentStock) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionMaterial).committed) }}</td>
            <td
              class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums"
              :class="isShort(row as ProduccionMaterial) ? 'text-error-600 dark:text-error-400' : ''"
            >
              {{ formatQty((row as ProduccionMaterial).available) }}
            </td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionMaterial).minStockQty) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ format((row as ProduccionMaterial).avgUnitCost) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">
              {{ format((row as ProduccionMaterial).currentStock * (row as ProduccionMaterial).avgUnitCost) }}
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="filterActions(getActions(row as ProduccionMaterial))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionMaterialFormModal v-model:open="showForm" :material="editing" />
    <ProduccionMaterialDetailModal v-if="showDetail" v-model:open="showDetail" :material="detail" />
    <ProduccionMovementFormModal v-model:open="showAdjust" mode="adjust" :material-id="adjustMaterialId" />
  </div>
</template>
