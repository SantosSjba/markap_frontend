<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useService } from '@shared/presentation/di/services'
import { formatDateTime, toCalendarDateString } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type { CurrencyCode } from '@shared/utils/money'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { produccionCatalogRepositoryKey } from '../../application/ports/catalog.port'
import { useProduccionFurnitureCategoryOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import {
  useDeleteProduccionCatalogItem,
  useProduccionCatalogList,
  useProduccionCatalogStats,
} from '../composables/useProduccionCatalog'
import type {
  ListProduccionFurnitureParams,
  ProduccionFurnitureListItem,
} from '../../domain/catalog.types'
import ProduccionMuebleFormModal from '../components/ProduccionMuebleFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const repo = useService(produccionCatalogRepositoryKey)
const router = useRouter()
const route = useRoute()
const ITEMS = 10

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const categoryFilter = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const includeCustom = ref(false)
const page = ref(1)
const limit = ref(ITEMS)

const listParams = computed<ListProduccionFurnitureParams>(() => ({
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  category: categoryFilter.value || undefined,
  isActive: statusFilter.value === 'all' ? undefined : statusFilter.value === 'active',
  includeCustom: includeCustom.value,
}))
watch([debouncedSearch, categoryFilter, statusFilter, includeCustom], () => {
  page.value = 1
})

const { data: result, isFetching, isError, error, refetch } = useProduccionCatalogList(listParams)
const { data: stats } = useProduccionCatalogStats()
const { options: categoryOptions } = useProduccionFurnitureCategoryOptions()

// KPI «categoría principal»: sobre los muebles activos del catálogo (hasta 100)
const { data: activeSample } = useProduccionCatalogList(
  ref<ListProduccionFurnitureParams>({ page: 1, limit: 100, isActive: true, includeCustom: false }),
)
const topCategory = computed(() => {
  const counts = new Map<string, number>()
  for (const r of activeSample.value?.data ?? []) counts.set(r.category, (counts.get(r.category) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  return top ? { name: top[0], count: top[1] } : null
})

// KPI «a medida»: total con fichas a medida − total del catálogo (dos conteos de 1 fila)
const { data: withCustomCount } = useProduccionCatalogList(
  ref<ListProduccionFurnitureParams>({ page: 1, limit: 1, includeCustom: true }),
)
const { data: catalogCount } = useProduccionCatalogList(
  ref<ListProduccionFurnitureParams>({ page: 1, limit: 1, includeCustom: false }),
)
const customCount = computed(() =>
  withCustomCount.value && catalogCount.value
    ? Math.max(0, withCustomCount.value.total - catalogCount.value.total)
    : null,
)

const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)
const activeFilterCount = computed(
  () => (categoryFilter.value ? 1 : 0) + (statusFilter.value !== 'all' ? 1 : 0) + (includeCustom.value ? 1 : 0),
)
function clearFilters() {
  categoryFilter.value = ''
  statusFilter.value = 'all'
  includeCustom.value = false
}

const columns = [
  { key: 'name', label: 'Mueble', align: 'left' as const, sortable: true },
  { key: 'category', label: 'Categoría', align: 'left' as const },
  { key: 'referencePrice', label: 'Precio ref.', help: 'Precio referencial de venta de una unidad.', align: 'left' as const },
  { key: 'isActive', label: 'Estado', align: 'left' as const },
  { key: 'bomLineCount', label: 'BOM', help: 'Cantidad de líneas en la lista de materiales del mueble.', align: 'left' as const },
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

const goDetail = (r: ProduccionFurnitureListItem) => router.push(`${PRODUCCION_BASE_PATH}/catalogo/${r.id}`)

// Alta (modal) — también con ?new=1
const showNew = ref(false)
function openNew() {
  showNew.value = true
}
// `?new=1` abre el modal en cuanto hay permiso de escritura; el parámetro se quita al atenderlo
watch(
  [() => route.query.new, canWrite],
  ([flag, write]) => {
    if (flag === undefined) return
    if (flag === '1' && !write) return
    if (flag === '1') showNew.value = true
    const { new: _n, ...rest } = route.query
    void _n
    void router.replace({ query: rest })
  },
  { immediate: true },
)
function onCreated(f: { id: string }) {
  void router.push(`${PRODUCCION_BASE_PATH}/catalogo/${f.id}?tab=bom`)
}

const { mutateAsync: deleteItem } = useDeleteProduccionCatalogItem()
async function confirmDelete(r: ProduccionFurnitureListItem) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar mueble?',
    text: `${r.code} — ${r.name}`,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await deleteItem(r.id)
  } catch {
    void 0
  }
}

const getActions = (r: ProduccionFurnitureListItem) => [
  { label: 'Ver ficha', icon: 'lucide:eye', onClick: () => goDetail(r) },
  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => confirmDelete(r) },
]

const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const exportRows = await fetchAllPages((p, l) => repo.getList({ ...listParams.value, page: p, limit: l }), 100)
  await exportToExcel({
    fileName: `catalogo_muebles_${toCalendarDateString()}`,
    sheetName: 'Catálogo',
    columns: [
      { header: 'Código', key: 'code', width: 16 },
      { header: 'Nombre', key: 'name', width: 32 },
      { header: 'Categoría', key: 'category', width: 14 },
      { header: 'Precio ref.', key: 'referencePrice', width: 14 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Estado', key: 'status', width: 12 },
      { header: 'A medida', key: 'custom', width: 10 },
      { header: 'Líneas BOM', key: 'bomLineCount', width: 12 },
      { header: 'Actualizado', key: 'updatedAt', width: 18 },
    ],
    rows: exportRows.map((r) => ({
      code: r.code,
      name: r.name,
      category: r.category,
      referencePrice: r.referencePrice,
      currency: r.referencePriceCurrency,
      status: r.isActive ? 'Activo' : 'Inactivo',
      custom: r.isCustom ? 'Sí' : 'No',
      bomLineCount: r.bomLineCount,
      updatedAt: formatDateTime(r.updatedAt),
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Catálogo de muebles" subtitle="Fichas de producto para costeo, cotizaciones y órdenes de trabajo.">
      <template #actions>
        <div class="flex flex-wrap gap-2">
          <BaseButton variant="outline" class="flex items-center gap-2" :loading="isExporting" title="Exportar a Excel" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" @click="openNew">
            <AppIcon icon="lucide:plus" :size="18" class="mr-1.5" />
            Nuevo mueble
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Activos" :value="stats ? String(stats.active) : '—'" :subtitle="stats ? `de ${stats.total}` : undefined">
        <template #icon><AppIcon icon="lucide:armchair" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivos" :value="stats ? String(stats.inactive) : '—'">
        <template #icon><AppIcon icon="lucide:archive" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Categoría principal" help="Categoría con más muebles activos." :value="topCategory?.name ?? '—'" :subtitle="topCategory ? `${topCategory.count} muebles` : undefined">
        <template #icon><AppIcon icon="lucide:layers" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Muebles a medida" help="Fichas de muebles hechos para un cliente desde una cotización o pedido. No se listan salvo con «Incluir a medida»." :value="customCount == null ? '—' : String(customCount)" subtitle="fichas de cotizaciones y pedidos">
        <template #icon><AppIcon icon="lucide:ruler" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <LoadingState v-if="isFetching && !result" />
      <div v-else-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable empty-text="No hay muebles con estos filtros." :columns="columns" :data="rows" row-key="id" :loading="isFetching">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por código o nombre…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.catalogo.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                <FormSelect
                  :model-value="categoryFilter"
                  label="Categoría"
                  :options="[{ value: '', label: 'Todas las categorías' }, ...categoryOptions]"
                  @update:model-value="categoryFilter = ($event as string | null) ?? ''"
                />
                <FormSelect
                  v-model="statusFilter"
                  label="Estado"
                  :options="[{ value: 'all', label: 'Todos' }, { value: 'active', label: 'Activos' }, { value: 'inactive', label: 'Inactivos' }]"
                />
                <FormCheckbox
                  v-model="includeCustom"
                  label="Incluir a medida"
                  help="Muestra también los muebles hechos para un cliente desde una cotización. Por defecto no se listan."
                  class="pb-2"
                />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="text-left" @click="goDetail(row as ProduccionFurnitureListItem)">
                <span class="block font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ (row as ProduccionFurnitureListItem).name }}</span>
                <span class="block text-xs text-gray-400 dark:text-gray-500">
                  {{ (row as ProduccionFurnitureListItem).code }}
                  <template v-if="(row as ProduccionFurnitureListItem).isCustom && (row as ProduccionFurnitureListItem).customClientName">
                    · a medida para {{ (row as ProduccionFurnitureListItem).customClientName }}
                  </template>
                </span>
              </button>
            </td>
            <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as ProduccionFurnitureListItem).category }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm tabular-nums">
              {{ format((row as ProduccionFurnitureListItem).referencePrice, (row as ProduccionFurnitureListItem).referencePriceCurrency as CurrencyCode) }}
            </td>
            <td class="px-4 py-3 text-sm">
              <div class="flex flex-wrap gap-1">
                <Badge :variant="(row as ProduccionFurnitureListItem).isActive ? 'success' : 'neutral'">
                  {{ (row as ProduccionFurnitureListItem).isActive ? 'Activo' : 'Inactivo' }}
                </Badge>
                <Badge v-if="(row as ProduccionFurnitureListItem).isCustom" variant="info">A medida</Badge>
              </div>
            </td>
            <td class="px-4 py-3 text-sm tabular-nums">{{ (row as ProduccionFurnitureListItem).bomLineCount }}</td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="filterActions(getActions(row as ProduccionFurnitureListItem))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionMuebleFormModal v-model:open="showNew" @created="onCreated" />
  </div>
</template>
