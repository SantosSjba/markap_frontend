<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite, canAdmin, filterActions } = useApplicationAccess('alquileres')

import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { propertiesRepositoryKey } from '../../application/ports/properties.port'
import { useService } from '@shared/presentation/di/services'
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { RowSelectionState } from '@tanstack/vue-table'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import {
  usePropertiesList,
  usePropertyStats,
  usePropertyTypes,
  useUpdatePropertyListingStatus,
  useDeleteProperty,
  usePropertyCurrencies,
} from '../composables/useProperties'
import type { PropertyListItem, ListPropertiesParams } from '../../domain/property.types'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate, toCalendarDateString } from '@shared/utils/formatters'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
const propertiesRepository = useService(propertiesRepositoryKey)

const router = useRouter()
const ITEMS_PER_PAGE = 10

const tableRowSelection = ref<RowSelectionState>({})

const listParams = ref<ListPropertiesParams>({
  applicationSlug: 'alquileres',
  page: 1,
  limit: ITEMS_PER_PAGE,
})
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const filterListingStatus = ref<string>('')
const filterPropertyTypeId = ref<string>('')

const {
  data: listResult,
  isFetching: fetchingList,
  isError: listQueryError,
  error: listFetchError,
  refetch: refetchList,
} = usePropertiesList(listParams)
const {
  data: stats,
  isLoading: loadingStats,
  isError: statsQueryError,
  error: statsFetchError,
  refetch: refetchStats,
} = usePropertyStats('alquileres')
const {
  data: propertyTypes,
  isError: propertyTypesQueryError,
  error: propertyTypesFetchError,
  refetch: refetchPropertyTypes,
} = usePropertyTypes()

const properties = computed(() => listResult.value?.data ?? [])
const totalFromApi = computed(() => listResult.value?.total ?? 0)

watch(
  [debouncedSearch, filterListingStatus, filterPropertyTypeId],
  () => {
    listParams.value = {
      ...listParams.value,
      page: 1,
      search: debouncedSearch.value.trim() || undefined,
      listingStatus: filterListingStatus.value || undefined,
      propertyTypeId: filterPropertyTypeId.value || undefined,
    }
  },
  { immediate: true },
)

const onPageChange = (page: number) => {
  listParams.value = { ...listParams.value, page }
}

const onPageSizeChange = (size: number) => {
  listParams.value = { ...listParams.value, limit: size, page: 1 }
}

const tableColumns = [
  {
    key: 'propiedad',
    label: 'Propiedad',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => {
      const p = r as PropertyListItem
      return `${p.code} ${p.addressLine} ${p.districtName}`
    },
  },
  {
    key: 'propietario',
    label: 'Propietario',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => (r as PropertyListItem).ownerFullName,
  },
  {
    key: 'inquilino',
    label: 'Inquilino',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => (r as PropertyListItem).activeRentalTenantName ?? '',
  },
  {
    key: 'estado',
    label: 'Estado',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => (r as PropertyListItem).listingStatus ?? '',
  },
  {
    key: 'vencimiento',
    label: 'Vencimiento',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => {
      const d = (r as PropertyListItem).activeRentalEndDate
      return d ? new Date(d).getTime() : 0
    },
  },
  {
    key: 'alquiler',
    label: 'Alquiler',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => (r as PropertyListItem).monthlyRent ?? -1,
  },
  { key: 'actions', label: '', align: 'right' as const },
]

const goToNew = () => router.push('/alquileres/propiedades/nueva')
const goToEdit = (row: PropertyListItem) => router.push(`/alquileres/propiedades/${row.id}/editar`)
const goToRentalHistory = (row: PropertyListItem) =>
  router.push(`/alquileres/propiedades/${row.id}/historial-alquileres`)

const showStatusModal = ref(false)
const propertyForStatus = ref<PropertyListItem | null>(null)
const newListingStatus = ref<'RENTED' | 'EXPIRING' | 'MAINTENANCE'>('RENTED')
const statusModalError = ref('')
const updateListingStatusMutation = useUpdatePropertyListingStatus()

const openChangeStatusModal = (row: PropertyListItem) => {
  propertyForStatus.value = row
  newListingStatus.value =
    row.listingStatus === 'RENTED' ||
    row.listingStatus === 'EXPIRING' ||
    row.listingStatus === 'MAINTENANCE'
      ? row.listingStatus
      : 'RENTED'
  statusModalError.value = ''
  showStatusModal.value = true
}

const closeStatusModal = () => {
  showStatusModal.value = false
  propertyForStatus.value = null
  statusModalError.value = ''
}

const listingStatusChangeOptions = [
  { value: 'RENTED' as const, label: 'Alquilada' },
  { value: 'EXPIRING' as const, label: 'Por Vencer' },
  { value: 'MAINTENANCE' as const, label: 'En Mantenimiento' },
]

const saveListingStatus = () => {
  if (!propertyForStatus.value) return
  statusModalError.value = ''
  updateListingStatusMutation.mutate(
    { id: propertyForStatus.value.id, listingStatus: newListingStatus.value },
    {
      onSuccess: () => closeStatusModal(),
      onError: (err: unknown) => {
        statusModalError.value = getApiErrorMessage(err, 'No se pudo cambiar el estado')
      },
    },
  )
}

// Confirm delete modal
const showDeleteModal = ref(false)
const propertyToDelete = ref<PropertyListItem | null>(null)
const { mutate: deleteProperty, isPending: isDeletingProperty } = useDeleteProperty()

const openDeleteModal = (row: PropertyListItem) => {
  propertyToDelete.value = row
  showDeleteModal.value = true
}

const closeDeleteModal = () => {
  showDeleteModal.value = false
  propertyToDelete.value = null
}

const executeDeleteProperty = () => {
  if (!propertyToDelete.value) return
  deleteProperty(propertyToDelete.value.id, { onSuccess: closeDeleteModal })
}

const getActions = (row: PropertyListItem) => {
  const items: { label: string; icon: string; onClick: () => void }[] = [
    { label: 'Editar', icon: 'lucide:pencil', onClick: () => goToEdit(row) },
    {
      label: 'Historial de alquileres',
      icon: 'lucide:history',
      onClick: () => goToRentalHistory(row),
    },
  ]
  if (row.hasActiveRental) {
    items.push({
      label: 'Cambiar estado',
      icon: 'lucide:refresh-cw',
      onClick: () => openChangeStatusModal(row),
    })
  }
  items.push({ label: 'Eliminar', icon: 'lucide:trash-2', onClick: () => openDeleteModal(row) })
  return items
}

const paginationProps = computed(() => {
  const page = listParams.value.page ?? 1
  const limit = listParams.value.limit ?? ITEMS_PER_PAGE
  const totalPages = Math.max(1, Math.ceil(totalFromApi.value / limit))
  return {
    currentPage: page,
    totalPages,
    totalItems: totalFromApi.value,
    pageSize: limit,
    hasPrevPage: page > 1,
    hasNextPage: page < totalPages,
  }
})

const statusOptions = [
  { value: '', label: 'Todos los estados' },
  { value: 'RENTED', label: 'Alquilada' },
  { value: 'AVAILABLE', label: 'Disponible' },
  { value: 'EXPIRING', label: 'Por Vencer' },
  { value: 'MAINTENANCE', label: 'En Mantenimiento' },
]

const typeOptions = computed(() => {
  const base = [{ value: '', label: 'Todos los tipos' }]
  const types = propertyTypes.value ?? []
  return [...base, ...types.map((t) => ({ value: t.id, label: t.name }))]
})

function listingStatusVariant(
  status: string | null,
): 'success' | 'info' | 'warning' | 'error' | 'neutral' {
  if (!status) return 'neutral'
  switch (status) {
    case 'RENTED':
      return 'success'
    case 'AVAILABLE':
      return 'info'
    case 'EXPIRING':
      return 'error'
    case 'MAINTENANCE':
      return 'warning'
    default:
      return 'neutral'
  }
}

function listingStatusLabel(status: string | null): string {
  if (!status) return '—'
  switch (status) {
    case 'RENTED':
      return 'Alquilada'
    case 'AVAILABLE':
      return 'Disponible'
    case 'EXPIRING':
      return 'Por Vencer'
    case 'MAINTENANCE':
      return 'En Mantenimiento'
    default:
      return status
  }
}

const { data: currencies } = usePropertyCurrencies()
function currencySymbol(code: string | undefined): string {
  return (currencies.value ?? []).find((c) => c.code === code)?.symbol ?? code ?? 'S/'
}

function formatRent(monthlyRent: number | null, rentCurrency?: string): string {
  if (monthlyRent == null) return '—'
  return `${currencySymbol(rentCurrency ?? 'PEN')} ${Number(monthlyRent).toLocaleString('es-PE')} mensual`
}

function formatDate(d: string | null | undefined): string {
  if (!d) return '—'
  try {
    return formatShortDate(d)
  } catch {
    return d
  }
}

const { isExporting, exportToExcel } = useExcelExport()

async function handleExport() {
  // Todas las páginas: el backend topa cada página en 50 filas
  const rows = await fetchAllPages((page, limit) =>
    propertiesRepository.getList({
      applicationSlug: 'alquileres',
      page,
      limit,
      search: searchInput.value.trim() || undefined,
      listingStatus: filterListingStatus.value || undefined,
      propertyTypeId: filterPropertyTypeId.value || undefined,
    }),
  )
  const now = toCalendarDateString()
  await exportToExcel({
    fileName: `propiedades_${now}`,
    sheetName: 'Propiedades',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Dirección', key: 'addressLine', width: 32 },
      { header: 'Distrito', key: 'districtName', width: 18 },
      { header: 'Tipo', key: 'propertyTypeName', width: 16 },
      { header: 'Área (m²)', key: 'area', width: 12 },
      { header: 'Propietario', key: 'ownerFullName', width: 26 },
      { header: 'Inquilino activo', key: 'activeRentalTenantName', width: 26 },
      { header: 'Estado', key: 'listingStatus', width: 18 },
      { header: 'Vencimiento contrato', key: 'activeRentalEndDate', width: 20 },
      { header: 'Moneda', key: 'rentCurrency', width: 10 },
      { header: 'Alquiler mensual', key: 'monthlyRent', width: 18 },
    ],
    rows: rows.map((p: PropertyListItem) => ({
      code: p.code,
      addressLine: p.addressLine,
      districtName: p.districtName,
      propertyTypeName: p.propertyTypeName,
      area: p.area ?? '—',
      ownerFullName: p.ownerFullName,
      activeRentalTenantName: p.activeRentalTenantName ?? 'Sin inquilino',
      listingStatus: listingStatusLabel(p.listingStatus),
      activeRentalEndDate:
        p.hasActiveRental && p.activeRentalEndDate ? formatDate(p.activeRentalEndDate) : '—',
      rentCurrency: p.rentCurrency ?? 'PEN',
      monthlyRent: p.monthlyRent ?? '—',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <PageHeader
      title="Propiedades"
      subtitle="Gestión de propiedades en administración"
    >
      <template #actions>
        <div class="flex gap-2 w-full sm:w-auto">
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
        <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="goToNew">
          <AppIcon icon="lucide:plus" :size="18" />
          Nueva Propiedad
        </BaseButton>
      </div>
      </template>
    </PageHeader>

    <!-- Stats -->
    <div
      v-if="statsQueryError"
      class="rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center gap-3 border-gray-200 dark:border-gray-800 bg-warning-50 dark:bg-warning-500/15"
    >
      <span class="max-w-xl text-error-500 dark:text-error-400">{{ getApiErrorMessage(statsFetchError) }}</span>
      <BaseButton variant="outline" size="sm" class="ml-auto shrink-0" @click="() => refetchStats()">Reintentar</BaseButton>
    </div>
    <div
      v-else
      class="grid grid-cols-2 sm:grid-cols-4 gap-3"
    >
      <StatsCard compact :title="'Total'" :value="String(stats?.total ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:building-2" :size="20" color="var(--color-primary)" /></template>
      </StatsCard>
      <StatsCard compact :title="'Alquiladas'" :value="String(stats?.rented ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" color="#16a34a" /></template>
      </StatsCard>
      <StatsCard compact :title="'Disponibles'" :value="String(stats?.available ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:door-open" :size="20" color="#2563eb" /></template>
      </StatsCard>
      <StatsCard compact :title="'Por Vencer'" :value="String(stats?.expiring ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" color="#dc2626" /></template>
      </StatsCard>
    </div>

    <div
      v-if="propertyTypesQueryError"
      class="rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center gap-3 border-gray-200 dark:border-gray-800 bg-warning-50 dark:bg-warning-500/15"
    >
      <span class="text-gray-800 dark:text-white/90">No se cargaron los tipos de propiedad para el filtro.</span>
      <span class="text-xs max-w-md text-error-500 dark:text-error-400">{{ getApiErrorMessage(propertyTypesFetchError) }}</span>
      <BaseButton variant="outline" size="sm" class="ml-auto shrink-0" @click="() => refetchPropertyTypes()">Reintentar</BaseButton>
    </div>

    <!-- Table -->
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="overflow-x-auto">
        <div
          v-if="listQueryError"
          class="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center"
        >
          <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(listFetchError) }}</p>
          <BaseButton variant="outline" size="sm" @click="() => refetchList()">Reintentar</BaseButton>
        </div>
        <template v-else>
          <DataTable
            v-model:row-selection="tableRowSelection"
            selectable
            empty-text="No hay propiedades en esta página."
            :columns="tableColumns"
            :data="properties"
            row-key="id"
            :loading="fetchingList"
          >
            <template #toolbar>
              <div class="flex-1 min-w-0">
                <SearchInput v-model="searchInput" placeholder="Buscar por dirección, código, propietario o inquilino..." />
              </div>
              <div class="flex flex-wrap gap-3 shrink-0 sm:flex-nowrap">
                <div class="w-full sm:w-[175px] min-w-0">
                  <FormSelect v-model="filterListingStatus" :options="statusOptions" placeholder="Todos los estados" />
                </div>
                <div class="w-full sm:w-[175px] min-w-0">
                  <FormSelect v-model="filterPropertyTypeId" :options="typeOptions" placeholder="Todos los tipos" />
                </div>
              </div>
            </template>
            <template #row="{ row }">
              <td class="py-3 px-4">
                <div class="flex items-center gap-3">
                  <AppIcon icon="lucide:building-2" :size="20" color="var(--color-text-muted)" class="shrink-0" />
                  <div>
                    <p class="font-medium text-gray-800 dark:text-white/90">
                      {{ (row as PropertyListItem).code }}
                    </p>
                    <p class="text-xs text-gray-400 dark:text-gray-500">
                      {{ (row as PropertyListItem).addressLine }}, {{ (row as PropertyListItem).districtName }}
                    </p>
                    <p class="text-xs mt-0.5 text-gray-500 dark:text-gray-400">
                      {{ (row as PropertyListItem).propertyTypeName }}
                      <template v-if="(row as PropertyListItem).area != null">
                        · {{ (row as PropertyListItem).area }} m²
                      </template>
                    </p>
                  </div>
                </div>
              </td>
              <td class="py-3 px-4">
                <span class="inline-flex items-center gap-1.5 text-sm text-gray-800 dark:text-white/90">
                  <AppIcon icon="lucide:user" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                  {{ (row as PropertyListItem).ownerFullName }}
                </span>
              </td>
              <td :class="((row as PropertyListItem).activeRentalTenantName) ? 'text-gray-800 dark:text-white/90' : 'text-gray-500 dark:text-gray-400'" class="py-3 px-4 text-sm">
                {{ (row as PropertyListItem).activeRentalTenantName || 'Sin inquilino' }}
              </td>
              <td class="py-3 px-4">
                <Badge :variant="listingStatusVariant((row as PropertyListItem).listingStatus)">
                  {{ listingStatusLabel((row as PropertyListItem).listingStatus) }}
                </Badge>
              </td>
              <td class="py-3 px-4 text-sm text-gray-500 dark:text-gray-400">
                {{ (row as PropertyListItem).hasActiveRental && (row as PropertyListItem).activeRentalEndDate
                  ? formatDate((row as PropertyListItem).activeRentalEndDate)
                  : '—' }}
              </td>
              <td class="py-3 px-4 text-sm text-gray-800 dark:text-white/90">
                {{ formatRent((row as PropertyListItem).monthlyRent, (row as PropertyListItem).rentCurrency) }}
              </td>
              <td class="py-3 px-4 text-right">
                <ActionsDropdown :items="filterActions(getActions(row as PropertyListItem))" />
              </td>
            </template>
          </DataTable>
          <div v-if="!listQueryError" class="border-t border-gray-200 dark:border-gray-800">
            <BasePagination
              v-bind="paginationProps"
              :show-page-size="true"
              @update:current-page="onPageChange"
              @update:page-size="onPageSizeChange"
            />
          </div>
        </template>
      </div>
    </BaseCard>

    <!-- Modal Cambiar estado (solo si tiene alquiler en vigencia) -->
    <BaseModal
      v-model="showStatusModal"
      title="Cambiar estado de la propiedad"
      size="sm"
    >
      <template v-if="propertyForStatus">
        <p class="text-sm mb-4 text-gray-500 dark:text-gray-400">
          {{ propertyForStatus.code }} – {{ propertyForStatus.addressLine }}
        </p>
        <p v-if="statusModalError" class="text-sm mb-3 px-3 py-2 rounded-lg text-error-500 dark:text-error-400 bg-error-50 dark:bg-error-500/15">
          {{ statusModalError }}
        </p>
        <FormSelect
          v-model="newListingStatus"
          label="Nuevo estado"
          :options="listingStatusChangeOptions"
          placeholder="Seleccionar"
        />
        <div class="flex justify-end gap-3 mt-6">
          <BaseButton variant="outline" @click="closeStatusModal">
            Cancelar
          </BaseButton>
          <BaseButton v-if="canWrite"
            variant="primary"
            :loading="updateListingStatusMutation.isPending.value"
            @click="saveListingStatus"
          >
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>

  <!-- Confirm Delete Property Modal -->
  <BaseModal v-model="showDeleteModal" :closable="true" size="sm" @close="closeDeleteModal">
    <template #title>
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-full flex items-center justify-center bg-error-50 dark:bg-error-500/15">
          <AppIcon class="text-error-500 dark:text-error-400" icon="lucide:trash-2" :size="16" />
        </div>
        <span class="text-base font-semibold text-gray-800 dark:text-white/90">Eliminar propiedad</span>
      </div>
    </template>
    <div class="p-4 space-y-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        ¿Estás seguro de que deseas eliminar la propiedad
        <span class="font-semibold text-gray-800 dark:text-white/90">{{ propertyToDelete?.addressLine }}</span>?
      </p>
      <p class="text-xs px-3 py-2 rounded-lg bg-warning-50 dark:bg-warning-500/15 text-warning-600 dark:text-orange-400">
        Esta acción desactivará la propiedad. Si tiene contratos activos, considera cancelarlos primero.
      </p>
    </div>
    <div class="flex justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-800">
      <BaseButton variant="ghost" @click="closeDeleteModal">Cancelar</BaseButton>
      <BaseButton v-if="canAdmin" variant="danger" :loading="isDeletingProperty" @click="executeDeleteProperty">
        <AppIcon icon="lucide:trash-2" :size="16" class="mr-1" />
        Eliminar
      </BaseButton>
    </div>
  </BaseModal>
  </div>
</template>
