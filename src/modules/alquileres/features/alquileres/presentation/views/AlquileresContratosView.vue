<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite, filterActions } = useApplicationAccess('alquileres')

import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { rentalsRepositoryKey } from '../../application/ports/rentals.port'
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
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useRentalsList, useRentalStats, useCancelRental } from '../composables/useRentals'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import type { RentalListItem, ListRentalsParams } from '../../domain/rental.types'
import { ALQUILERES_APP_SLUG } from '../../../../config/app.constants'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate, parseCalendarDate, toCalendarDateString } from '@shared/utils/formatters'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
const rentalsRepository = useService(rentalsRepositoryKey)

const router = useRouter()
const ITEMS_PER_PAGE = 10

const tableRowSelection = ref<RowSelectionState>({})

const listParams = ref<ListRentalsParams>({
  applicationSlug: ALQUILERES_APP_SLUG,
  page: 1,
  limit: ITEMS_PER_PAGE,
})
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const filterStatus = ref<'ALL' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED'>('ALL')

const {
  data: listResult,
  isFetching: fetchingList,
  isError: listQueryError,
  error: listFetchError,
  refetch: refetchList,
} = useRentalsList(listParams)
const {
  data: stats,
  isLoading: loadingStats,
  isError: statsQueryError,
  error: statsFetchError,
  refetch: refetchStats,
} = useRentalStats('alquileres')

const rentals = computed(() => listResult.value?.data ?? [])
const totalFromApi = computed(() => listResult.value?.total ?? 0)

watch(
  [debouncedSearch, filterStatus],
  () => {
    listParams.value = {
      ...listParams.value,
      page: 1,
      search: debouncedSearch.value.trim() || undefined,
      status: filterStatus.value === 'ALL' ? undefined : filterStatus.value,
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

function getDisplayStatus(
  item: RentalListItem,
): 'vigente' | 'proximo' | 'porVencer' | 'vencido' | 'cancelado' {
  // Cancelado antes de su fin: se distingue de los que vencieron
  if (item.status === 'CANCELLED') return 'cancelado'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = parseCalendarDate(item.startDate)
  start.setHours(0, 0, 0, 0)
  const end = parseCalendarDate(item.endDate)
  end.setHours(0, 0, 0, 0)
  if (item.status === 'EXPIRED' || end < today) return 'vencido'
  if (start > today) return 'proximo'
  const daysLeft = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysLeft <= 30) return 'porVencer'
  return 'vigente'
}

function getDaysLabel(item: RentalListItem): string {
  if (item.status === 'CANCELLED') return 'Contrato cancelado'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const end = parseCalendarDate(item.endDate)
  end.setHours(0, 0, 0, 0)
  const days = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (days < 0) return `Vence hace ${Math.abs(days)} días`
  if (days === 0) return 'Vence hoy'
  return `${days} días restantes`
}

function formatDate(d: string): string {
  return formatShortDate(d)
}

const { format: formatAmount } = useCurrencyCatalog()

function formatMoney(item: RentalListItem): string {
  return formatAmount(item.monthlyAmount, item.currency)
}

function formatGuarantee(item: RentalListItem): string {
  if (item.securityDeposit == null) return ''
  return `Garantía: ${formatAmount(item.securityDeposit, item.currency)}`
}

const statusBadgeVariant = (
  display: string,
): 'success' | 'info' | 'warning' | 'error' | 'neutral' => {
  switch (display) {
    case 'vigente':
      return 'success'
    case 'porVencer':
      return 'warning'
    case 'vencido':
      return 'error'
    case 'cancelado':
      return 'neutral'
    case 'proximo':
      return 'info'
    default:
      return 'neutral'
  }
}

const statusBadgeLabel = (display: string) => {
  switch (display) {
    case 'vigente':
      return 'Vigente'
    case 'porVencer':
      return 'Por Vencer'
    case 'vencido':
      return 'Vencido'
    case 'cancelado':
      return 'Cancelado'
    case 'proximo':
      return 'Próximo'
    default:
      return display
  }
}

const goToNew = () => router.push('/alquileres/contratos/nuevo')

const goToDetail = (item: RentalListItem) => router.push(`/alquileres/contratos/${item.id}`)
const goToEdit = (item: RentalListItem) => router.push(`/alquileres/contratos/${item.id}/editar`)
const goToFinancialConfig = (item: RentalListItem) =>
  router.push(`/alquileres/contratos/${item.id}/distribucion-financiera`)

// Cancel rental confirm modal
const showCancelModal = ref(false)
const rentalToCancel = ref<RentalListItem | null>(null)
const { mutate: cancelRental, isPending: isCancellingRental } = useCancelRental()

const openCancelModal = (item: RentalListItem) => {
  rentalToCancel.value = item
  showCancelModal.value = true
}

const closeCancelModal = () => {
  showCancelModal.value = false
  rentalToCancel.value = null
}

const executeCancelRental = () => {
  if (!rentalToCancel.value) return
  cancelRental(rentalToCancel.value.id, { onSuccess: closeCancelModal })
}

const getActions = (
  item: RentalListItem,
): { label: string; icon: string; onClick: () => void }[] => {
  const actions: { label: string; icon: string; onClick: () => void }[] = [
    { label: 'Ver detalle', icon: 'lucide:eye', onClick: () => goToDetail(item) },
    { label: 'Editar', icon: 'lucide:pencil', onClick: () => goToEdit(item) },
    {
      label: 'Distribución financiera',
      icon: 'lucide:sliders-horizontal',
      onClick: () => goToFinancialConfig(item),
    },
  ]
  if (item.status === 'ACTIVE') {
    actions.push({
      label: 'Cancelar contrato',
      icon: 'lucide:x-circle',
      onClick: () => openCancelModal(item),
    })
  }
  return actions
}

const tableColumns = [
  {
    key: 'alquiler',
    label: 'Alquiler',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => {
      const x = r as RentalListItem
      return `${x.code} ${x.propertyAddress}`
    },
  },
  {
    key: 'partes',
    label: 'Partes',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => {
      const x = r as RentalListItem
      return `${x.tenantName} ${x.ownerName}`
    },
  },
  {
    key: 'vigencia',
    label: 'Vigencia',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => parseCalendarDate((r as RentalListItem).endDate).getTime(),
  },
  {
    key: 'estado',
    label: 'Estado',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => getDisplayStatus(r as RentalListItem),
  },
  {
    key: 'monto',
    label: 'Alquiler',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => (r as RentalListItem).monthlyAmount,
  },
  { key: 'actions', label: '', align: 'right' as const },
]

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
  { value: 'ALL', label: 'Todos los estados' },
  { value: 'ACTIVE', label: 'Vigentes / Activos' },
  { value: 'EXPIRED', label: 'Vencidos' },
  { value: 'CANCELLED', label: 'Cancelados' },
]

const { isExporting, exportToExcel } = useExcelExport()

async function handleExport() {
  // Todas las páginas: el backend topa cada página en 50 filas
  const rows = await fetchAllPages((page, limit) =>
    rentalsRepository.getList({
      applicationSlug: ALQUILERES_APP_SLUG,
      page,
      limit,
      search: searchInput.value.trim() || undefined,
      status: filterStatus.value === 'ALL' ? undefined : filterStatus.value,
    }),
  )
  const now = toCalendarDateString()
  await exportToExcel({
    fileName: `alquileres_${now}`,
    sheetName: 'Alquileres',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Propiedad', key: 'propertyAddress', width: 32 },
      { header: 'Inquilino', key: 'tenantName', width: 26 },
      { header: 'Propietario', key: 'ownerName', width: 26 },
      { header: 'Inicio', key: 'startDate', width: 14 },
      { header: 'Vencimiento', key: 'endDate', width: 14 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Monto mensual', key: 'monthlyAmount', width: 16 },
      { header: 'Garantía', key: 'securityDeposit', width: 14 },
      { header: 'Con contrato', key: 'hasContract', width: 14 },
    ],
    rows: rows.map((r: RentalListItem) => ({
      code: r.code,
      propertyAddress: r.propertyAddress,
      tenantName: r.tenantName,
      ownerName: r.ownerName,
      startDate: formatDate(r.startDate),
      endDate: formatDate(r.endDate),
      status: statusBadgeLabel(getDisplayStatus(r)),
      currency: r.currency,
      monthlyAmount: Number(r.monthlyAmount),
      securityDeposit: r.securityDeposit ?? '—',
      hasContract: r.hasContract ? 'Sí' : 'No',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <PageHeader
      title="Alquileres"
      subtitle="Gestión de contratos de alquiler"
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
          Nuevo Alquiler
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
        <template #icon><AppIcon icon="lucide:file-text" :size="20" color="var(--color-primary)" /></template>
      </StatsCard>
      <StatsCard compact :title="'Vigentes'" :value="String(stats?.vigentes ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" color="#16a34a" /></template>
      </StatsCard>
      <StatsCard compact :title="'Por Vencer'" :value="String(stats?.porVencer ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" color="#d97706" /></template>
      </StatsCard>
      <StatsCard compact :title="'Vencidos'" :value="String(stats?.vencidos ?? 0)" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:circle-x" :size="20" color="#dc2626" /></template>
      </StatsCard>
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
            empty-text="No hay contratos en esta página."
            :columns="tableColumns"
            :data="rentals"
            row-key="id"
            :loading="fetchingList"
          >
            <template #toolbar>
              <div class="flex-1 min-w-0">
                <SearchInput v-model="searchInput" placeholder="Buscar por código, propiedad, inquilino o propietario..." />
              </div>
              <div class="flex flex-wrap gap-3 shrink-0 sm:flex-nowrap">
                <div class="w-full sm:w-[200px] min-w-0">
                  <FormSelect v-model="filterStatus" :options="statusOptions" placeholder="Todos los estados" />
                </div>
              </div>
            </template>
            <template #row="{ row }">
              <td class="py-3 px-4">
                <div class="flex items-center gap-3">
                  <span
                    class="size-2 shrink-0 rounded-full"
                    :class="{
                      'bg-error-500': getDisplayStatus(row as RentalListItem) === 'vencido',
                      'bg-warning-500': getDisplayStatus(row as RentalListItem) === 'porVencer',
                      'bg-blue-light-500': getDisplayStatus(row as RentalListItem) === 'proximo',
                      'bg-gray-400': getDisplayStatus(row as RentalListItem) === 'cancelado',
                      'bg-success-500': !['vencido', 'porVencer', 'proximo', 'cancelado'].includes(getDisplayStatus(row as RentalListItem)),
                    }"
                  />
                  <div>
                    <div class="flex items-center gap-2">
                      <AppIcon icon="lucide:file-text" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                      <span class="font-medium text-gray-800 dark:text-white/90">
                        {{ (row as RentalListItem).code }}
                      </span>
                    </div>
                    <p class="text-sm mt-0.5 text-gray-500 dark:text-gray-400">
                      {{ (row as RentalListItem).propertyAddress }}
                    </p>
                    <p v-if="(row as RentalListItem).hasContract" class="text-xs mt-1 flex items-center gap-1 text-gray-400 dark:text-gray-500">
                      <AppIcon icon="lucide:paperclip" :size="14" />
                      PDF Adjunto
                    </p>
                  </div>
                </div>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-col gap-1 text-sm">
                  <span class="flex items-center gap-1.5 text-gray-800 dark:text-white/90">
                    <AppIcon icon="lucide:user" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                    {{ (row as RentalListItem).tenantName }}
                  </span>
                  <span class="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    Inquilino
                  </span>
                  <span class="flex items-center gap-1.5 mt-1 text-gray-800 dark:text-white/90">
                    <AppIcon icon="lucide:building-2" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                    {{ (row as RentalListItem).ownerName }}
                  </span>
                  <span class="text-xs text-gray-500 dark:text-gray-400">Propietario</span>
                </div>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-col gap-0.5">
                  <span class="flex items-center gap-1.5 text-sm text-gray-800 dark:text-white/90">
                    <AppIcon icon="lucide:calendar" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                    {{ formatDate((row as RentalListItem).startDate) }} - {{ formatDate((row as RentalListItem).endDate) }}
                  </span>
                  <span :class="getDisplayStatus(row as RentalListItem) === 'cancelado' ? 'text-gray-500 dark:text-gray-400' : (getDisplayStatus(row as RentalListItem) === 'vencido'
                          ? 'var(--color-error)'
                          : getDisplayStatus(row as RentalListItem) === 'porVencer'
                            ? 'var(--color-warning)'
                            : getDisplayStatus(row as RentalListItem) === 'proximo') ? 'text-blue-light-500' : 'text-success-600 dark:text-success-500'"
                    class="text-xs font-medium"
                  >
                    {{ getDaysLabel(row as RentalListItem) }}
                  </span>
                </div>
              </td>
              <td class="py-3 px-4">
                <Badge :variant="statusBadgeVariant(getDisplayStatus(row as RentalListItem))">
                  {{ statusBadgeLabel(getDisplayStatus(row as RentalListItem)) }}
                </Badge>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-col gap-0.5 text-sm">
                  <span class="font-medium text-gray-800 dark:text-white/90">
                    {{ formatMoney(row as RentalListItem) }}
                  </span>
                  <span v-if="formatGuarantee(row as RentalListItem)" class="text-xs text-gray-500 dark:text-gray-400">
                    {{ formatGuarantee(row as RentalListItem) }}
                  </span>
                </div>
              </td>
              <td class="py-3 px-4 text-right">
                <ActionsDropdown :items="filterActions(getActions(row as RentalListItem))" />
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
  </div>

  <!-- Confirm Cancel Rental Modal -->
  <BaseModal v-model="showCancelModal" :closable="true" size="sm" @close="closeCancelModal">
    <template #title>
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-full flex items-center justify-center bg-error-50 dark:bg-error-500/15">
          <AppIcon class="text-error-500 dark:text-error-400" icon="lucide:x-circle" :size="16" />
        </div>
        <span class="text-base font-semibold text-gray-800 dark:text-white/90">Cancelar contrato</span>
      </div>
    </template>
    <div class="p-4 space-y-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        ¿Estás seguro de que deseas cancelar el contrato de
        <span class="font-semibold text-gray-800 dark:text-white/90">{{ rentalToCancel?.tenantName }}</span>
        en <span class="font-semibold text-gray-800 dark:text-white/90">{{ rentalToCancel?.propertyAddress }}</span>?
      </p>
      <p class="text-xs px-3 py-2 rounded-lg bg-warning-50 dark:bg-warning-500/15 text-warning-600 dark:text-orange-400">
        El contrato quedará marcado como <strong>Cancelado</strong>. Esta acción no se puede deshacer. El historial de pagos se conservará.
      </p>
    </div>
    <div class="flex justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-800">
      <BaseButton variant="ghost" @click="closeCancelModal">Cancelar</BaseButton>
      <BaseButton variant="danger" :loading="isCancellingRental" @click="executeCancelRental">
        <AppIcon icon="lucide:x-circle" :size="16" class="mr-1" />
        Cancelar contrato
      </BaseButton>
    </div>
  </BaseModal>
</template>
