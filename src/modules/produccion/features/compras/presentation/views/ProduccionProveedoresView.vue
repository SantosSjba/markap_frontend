<script setup lang="ts">
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import { produccionPurchasesRepositoryKey } from '../../application/ports/purchases.port'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { useService } from '@shared/presentation/di/services'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionSuppliersList, useSupplierMutations } from '../composables/useProduccionPurchases'
import type { ProduccionSupplierListItem } from '../../domain/purchases.types'
import ProduccionProveedorFormModal from '../components/ProduccionProveedorFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const router = useRouter()
const route = useRoute()
const { remove } = useSupplierMutations()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const page = ref(1)
const limit = ref(10)
watch(debouncedSearch, () => {
  page.value = 1
})

const { data: result, isFetching, isError, error, refetch } = useProduccionSuppliersList(
  computed(() => ({ page: page.value, limit: limit.value, search: debouncedSearch.value.trim() || undefined })),
)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)

const columns = [
  { key: 'companyName', label: 'Proveedor', align: 'left' as const },
  { key: 'contactName', label: 'Contacto', align: 'left' as const },
  { key: 'defaultCurrency', label: 'Moneda', align: 'left' as const },
  { key: 'paymentTermsDays', label: 'Plazo de pago', help: 'Días de crédito que da el proveedor para pagar. Es un dato de referencia.', align: 'left' as const },
  { key: 'linkedMaterialsCount', label: 'Materiales', help: 'Cantidad de materiales vinculados a este proveedor.', align: 'right' as const },
  { key: 'isActive', label: 'Estado', align: 'left' as const },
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

const goDetail = (r: ProduccionSupplierListItem) =>
  router.push(`${PRODUCCION_BASE_PATH}/compras/proveedores/${r.id}`)

// Alta / edición en modal — también con ?new=1
const showForm = ref(false)
const editingId = ref<string | null>(null)
function openNew() {
  editingId.value = null
  showForm.value = true
}
function openEdit(r: ProduccionSupplierListItem) {
  editingId.value = r.id
  showForm.value = true
}
watch(
  [() => route.query.new, canWrite],
  ([flag, write]) => {
    if (flag === undefined) return
    if (flag === '1' && !write) return
    if (flag === '1') openNew()
    const { new: _n, ...rest } = route.query
    void _n
    void router.replace({ query: rest })
  },
  { immediate: true },
)

async function confirmDelete(r: ProduccionSupplierListItem) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar proveedor?',
    text: r.companyName,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(r.id)
  } catch {
    void 0
  }
}
const getActions = (r: ProduccionSupplierListItem) => [
  { label: 'Ver ficha', icon: 'lucide:eye', onClick: () => goDetail(r) },
  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(r) },
  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => confirmDelete(r) },
]

const purchasesRepo = useService(produccionPurchasesRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((p, l) =>
    purchasesRepo.listSuppliers({ page: p, limit: l, search: debouncedSearch.value.trim() || undefined }),
  )
  await exportToExcel({
    fileName: `produccion_proveedores_${toCalendarDateString()}`,
    sheetName: 'Proveedores',
    columns: [
      { header: 'Razón social', key: 'companyName', width: 32 },
      { header: 'RUC', key: 'ruc', width: 14 },
      { header: 'Contacto', key: 'contactName', width: 22 },
      { header: 'Teléfono', key: 'phone', width: 14 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Moneda', key: 'defaultCurrency', width: 10 },
      { header: 'Plazo (días)', key: 'paymentTermsDays', width: 12 },
      { header: 'Materiales', key: 'linkedMaterialsCount', width: 12 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: all.map((r) => ({
      companyName: r.companyName,
      ruc: r.ruc,
      contactName: r.contactName ?? '',
      phone: r.phone ?? '',
      email: r.email ?? '',
      defaultCurrency: r.defaultCurrency,
      paymentTermsDays: r.paymentTermsDays ?? '',
      linkedMaterialsCount: r.linkedMaterialsCount,
      status: r.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}

// KPIs: conteos por estado (consultas de una fila; solo se usa `total`)
const activeQ = useProduccionSuppliersList(computed(() => ({ page: 1, limit: 1, isActive: true })))
const inactiveQ = useProduccionSuppliersList(computed(() => ({ page: 1, limit: 1, isActive: false })))
const allQ = useProduccionSuppliersList(computed(() => ({ page: 1, limit: 1 })))
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Proveedores" subtitle="Empresas que abastecen materiales al taller.">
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
          <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="openNew">
            <AppIcon icon="lucide:plus" :size="18" />
            Nuevo proveedor
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Proveedores" :value="String(allQ.data.value?.total ?? 0)" :loading="allQ.isPending.value">
        <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Activos" :value="String(activeQ.data.value?.total ?? 0)" :loading="activeQ.isPending.value">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivos" :value="String(inactiveQ.data.value?.total ?? 0)" :loading="inactiveQ.isPending.value">
        <template #icon><AppIcon icon="lucide:circle-pause" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="En esta búsqueda" :value="String(total)" :subtitle="debouncedSearch.trim() ? 'coinciden' : 'todos'" :loading="isFetching && !result">
        <template #icon><AppIcon icon="lucide:search" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <LoadingState v-if="isFetching && !result" />
      <div v-else-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable empty-text="Sin proveedores." :columns="columns" :data="rows" row-key="id" :loading="isFetching">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar empresa o RUC…" />
            </div>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="text-left" @click="goDetail(row as ProduccionSupplierListItem)">
                <span class="block font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ (row as ProduccionSupplierListItem).companyName }}</span>
                <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as ProduccionSupplierListItem).ruc }}</span>
              </button>
            </td>
            <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
              {{ (row as ProduccionSupplierListItem).contactName ?? '—' }}
              <span v-if="(row as ProduccionSupplierListItem).phone" class="block text-xs">{{ (row as ProduccionSupplierListItem).phone }}</span>
            </td>
            <td class="px-4 py-3 text-sm">{{ (row as ProduccionSupplierListItem).defaultCurrency }}</td>
            <td class="px-4 py-3 text-sm">
              {{ (row as ProduccionSupplierListItem).paymentTermsDays != null ? `${(row as ProduccionSupplierListItem).paymentTermsDays} días` : '—' }}
            </td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ (row as ProduccionSupplierListItem).linkedMaterialsCount }}</td>
            <td class="px-4 py-3">
              <Badge :variant="(row as ProduccionSupplierListItem).isActive ? 'success' : 'neutral'">
                {{ (row as ProduccionSupplierListItem).isActive ? 'Activo' : 'Inactivo' }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="filterActions(getActions(row as ProduccionSupplierListItem))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionProveedorFormModal v-model:open="showForm" :supplier-id="editingId" />
  </div>
</template>
