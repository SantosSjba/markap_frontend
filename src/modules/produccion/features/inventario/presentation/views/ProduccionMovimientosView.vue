<script setup lang="ts">
import { produccionInventoryRepositoryKey } from '../../application/ports/inventory.port'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { useService } from '@shared/presentation/di/services'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionAllMaterials, useProduccionMovementsList } from '../composables/useProduccionInventory'
import { formatQty, MOVEMENT_TYPE_LABELS, SOURCE_TYPE_OPTIONS } from '../labels'
import type { ProduccionStockMovement, ProduccionStockMovementType } from '../../domain/inventory.types'
import ProduccionMovementFormModal from '../components/ProduccionMovementFormModal.vue'
import ProduccionMovementOrigin from '../components/ProduccionMovementOrigin.vue'

const route = useRoute()
const { canWrite } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const materialFilter = ref('')
const typeFilter = ref('')
const sourceFilter = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const page = ref(1)
const limit = ref(20)

const { data: materialsRes } = useProduccionAllMaterials(ref({}))
const materialOptions = computed(() => [
  { value: '', label: 'Todos los materiales' },
  ...(materialsRes.value?.data ?? []).map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
])

// `?materialId=` preselecciona el material (enlaces desde otras pantallas)
watch(
  () => route.query.materialId,
  (id) => {
    if (typeof id === 'string') materialFilter.value = id
  },
  { immediate: true },
)
watch([debouncedSearch, materialFilter, typeFilter, sourceFilter, dateFrom, dateTo], () => {
  page.value = 1
})

// Todos los filtros (origen y fechas incluidos) se aplican en el servidor
const filterParams = computed(() => ({
  search: debouncedSearch.value.trim() || undefined,
  materialId: materialFilter.value || undefined,
  movementType: (typeFilter.value || undefined) as ProduccionStockMovementType | undefined,
  sourceType: sourceFilter.value || undefined,
  from: dateFrom.value || undefined,
  to: dateTo.value || undefined,
}))
const { data: result, isFetching, isError, error, refetch } = useProduccionMovementsList(
  computed(() => ({ page: page.value, limit: limit.value, ...filterParams.value })),
)

const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)
const activeFilterCount = computed(
  () =>
    (materialFilter.value ? 1 : 0) +
    (typeFilter.value ? 1 : 0) +
    (sourceFilter.value ? 1 : 0) +
    (dateFrom.value ? 1 : 0) +
    (dateTo.value ? 1 : 0),
)
function clearFilters() {
  materialFilter.value = ''
  typeFilter.value = ''
  sourceFilter.value = ''
  dateFrom.value = ''
  dateTo.value = ''
}

const columns = [
  { key: 'createdAt', label: 'Fecha', align: 'left' as const },
  { key: 'material', label: 'Material', align: 'left' as const },
  { key: 'movementType', label: 'Tipo', align: 'left' as const },
  { key: 'quantity', label: 'Cantidad', align: 'right' as const },
  { key: 'balanceAfter', label: 'Saldo', align: 'right' as const, help: 'Stock del material justo después de este movimiento. Puede quedar negativo si se sacó más de lo que había.' },
  { key: 'totalCost', label: 'Costo total', align: 'right' as const, help: 'Cantidad × costo por unidad del movimiento, en moneda base. «—» si no tiene costo.' },
  { key: 'origin', label: 'Origen', align: 'left' as const, help: 'Qué generó el movimiento. Las recepciones de compra y los consumos o devoluciones de OT enlazan a su documento.' },
  { key: 'reference', label: 'Referencia', align: 'left' as const },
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

const typeClass = (t: ProduccionStockMovementType) =>
  t === 'IN'
    ? 'text-success-600 dark:text-success-400'
    : t === 'OUT'
      ? 'text-error-600 dark:text-error-400'
      : 'text-warning-600 dark:text-warning-400'

const showAdjust = ref(false)
const showManual = ref(false)

const inventoryRepo = useService(produccionInventoryRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((p, l) => inventoryRepo.listMovements({ page: p, limit: l, ...filterParams.value }))
  await exportToExcel({
    fileName: `produccion_movimientos_${toCalendarDateString()}`,
    sheetName: 'Movimientos',
    columns: [
      { header: 'Fecha', key: 'createdAt', width: 18 },
      { header: 'Material', key: 'material', width: 32 },
      { header: 'Tipo', key: 'type', width: 12 },
      { header: 'Cantidad', key: 'quantity', width: 12 },
      { header: 'Saldo', key: 'balanceAfter', width: 12 },
      { header: `Costo unit. (${baseCurrency.value})`, key: 'unitCost', width: 16 },
      { header: 'Referencia', key: 'reference', width: 24 },
    ],
    rows: all.map((m) => ({
      createdAt: formatDateTime(m.createdAt),
      material: `${m.materialCode} — ${m.materialName}`,
      type: MOVEMENT_TYPE_LABELS[m.movementType] ?? m.movementType,
      quantity: m.quantity,
      balanceAfter: m.balanceAfter,
      unitCost: m.unitCost ?? '',
      reference: m.reference ?? '',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Movimientos" subtitle="Kardex de ingresos, salidas y ajustes de inventario.">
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
          <BaseButton v-if="canWrite" variant="outline" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="showAdjust = true">
            <AppIcon icon="lucide:scale" :size="18" />
            Ajuste de inventario
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="showManual = true">
            <AppIcon icon="lucide:plus" :size="18" />
            Ingreso / salida manual
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <BaseCard padding="none" class="block overflow-hidden">
      <LoadingState v-if="isFetching && !result" />
      <div v-else-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable empty-text="Sin movimientos con estos filtros." :columns="columns" :data="rows" row-key="id" :loading="isFetching">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar referencia o material…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.movimientos.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <FormSelect v-model="materialFilter" label="Material" :options="materialOptions" />
                <FormSelect
                  v-model="typeFilter"
                  label="Tipo"
                  help="Ingreso suma al stock, Salida resta y Ajuste deja el stock en la cantidad contada."
                  :options="[{ value: '', label: 'Todos los tipos' }, ...Object.entries(MOVEMENT_TYPE_LABELS).map(([value, label]) => ({ value, label }))]"
                />
                <FormSelect
                  v-model="sourceFilter"
                  label="Origen"
                  help="Qué generó el movimiento: registro manual, ajuste, recepción de una compra, consumo de una OT o devolución de una OT."
                  :options="[{ value: '', label: 'Todos los orígenes' }, ...SOURCE_TYPE_OPTIONS]"
                />
                <FormInput v-model="dateFrom" type="date" label="Desde" />
                <FormInput v-model="dateTo" type="date" label="Hasta" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDateTime((row as ProduccionStockMovement).createdAt) }}</td>
            <td class="px-4 py-3">
              <span class="block text-sm font-medium text-gray-800 dark:text-white/90">{{ (row as ProduccionStockMovement).materialName }}</span>
              <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as ProduccionStockMovement).materialCode }}</span>
            </td>
            <td class="px-4 py-3 text-sm font-medium" :class="typeClass((row as ProduccionStockMovement).movementType)">
              {{ MOVEMENT_TYPE_LABELS[(row as ProduccionStockMovement).movementType] }}
            </td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionStockMovement).quantity) }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionStockMovement).balanceAfter) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">
              {{ (row as ProduccionStockMovement).totalCost != null ? format((row as ProduccionStockMovement).totalCost) : '—' }}
            </td>
            <td class="px-4 py-3"><ProduccionMovementOrigin :movement="row as ProduccionStockMovement" /></td>
            <td class="max-w-[180px] truncate px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
              {{ (row as ProduccionStockMovement).reference ?? '—' }}
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionMovementFormModal v-model:open="showAdjust" mode="adjust" :material-id="materialFilter" />
    <ProduccionMovementFormModal v-model:open="showManual" mode="manual" :material-id="materialFilter" />
  </div>
</template>
