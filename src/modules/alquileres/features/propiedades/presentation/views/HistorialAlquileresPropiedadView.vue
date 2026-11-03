<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { filterActions } = useApplicationAccess('alquileres')

import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import { usePropertyById } from '../composables/useProperties'
import { useRentalsList } from '../../../alquileres/presentation/composables/useRentals'
import type { ListRentalsParams, RentalListItem } from '../../../alquileres/domain/rental.types'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate, parseCalendarDate } from '@shared/utils/formatters'
import { ALQUILERES_APP_SLUG } from '../../../../config/app.constants'

const route = useRoute()
const router = useRouter()
const ITEMS_PER_PAGE = 10

const propertyId = computed(() => String(route.params.id ?? ''))
const { data: property } = usePropertyById(propertyId)

const listParams = ref<ListRentalsParams>({
  applicationSlug: ALQUILERES_APP_SLUG,
  page: 1,
  limit: ITEMS_PER_PAGE,
  propertyId: propertyId.value,
})
watch(propertyId, (id) => {
  listParams.value = { ...listParams.value, page: 1, propertyId: id }
})

const {
  data: listResult,
  isFetching: fetchingList,
  isError: listQueryError,
  error: listFetchError,
  refetch: refetchList,
} = useRentalsList(listParams)

const rentals = computed(() => listResult.value?.data ?? [])
const totalFromApi = computed(() => listResult.value?.total ?? 0)

const onPageChange = (page: number) => {
  listParams.value = { ...listParams.value, page }
}

const onPageSizeChange = (size: number) => {
  listParams.value = { ...listParams.value, limit: size, page: 1 }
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

type HistoryStatus = 'vigente' | 'proximo' | 'finalizado' | 'cancelado'

/** A diferencia del listado de contratos, el historial distingue cancelados de finalizados. */
function getHistoryStatus(item: RentalListItem): HistoryStatus {
  if (item.status === 'CANCELLED') return 'cancelado'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = parseCalendarDate(item.startDate)
  start.setHours(0, 0, 0, 0)
  const end = parseCalendarDate(item.endDate)
  end.setHours(0, 0, 0, 0)
  if (item.status === 'EXPIRED' || end < today) return 'finalizado'
  if (start > today) return 'proximo'
  return 'vigente'
}

const statusBadgeVariant = (status: HistoryStatus): 'success' | 'info' | 'error' | 'neutral' => {
  switch (status) {
    case 'vigente':
      return 'success'
    case 'proximo':
      return 'info'
    case 'cancelado':
      return 'error'
    default:
      return 'neutral'
  }
}

const statusBadgeLabel = (status: HistoryStatus) => {
  switch (status) {
    case 'vigente':
      return 'Vigente'
    case 'proximo':
      return 'Próximo'
    case 'cancelado':
      return 'Cancelado'
    default:
      return 'Finalizado'
  }
}

const { format: formatAmount } = useCurrencyCatalog()

function durationLabel(item: RentalListItem): string {
  const start = parseCalendarDate(item.startDate)
  const end = parseCalendarDate(item.endDate)
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth())
  if (months <= 0) return 'Menos de 1 mes'
  return months === 1 ? '1 mes' : `${months} meses`
}

const tableColumns = [
  {
    key: 'contrato',
    label: 'Contrato',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => (r as RentalListItem).code,
  },
  {
    key: 'inquilino',
    label: 'Inquilino',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => (r as RentalListItem).tenantName,
  },
  {
    key: 'periodo',
    label: 'Periodo',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => parseCalendarDate((r as RentalListItem).startDate).getTime(),
  },
  {
    key: 'monto',
    label: 'Monto mensual',
    align: 'left' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => (r as RentalListItem).monthlyAmount,
  },
  {
    key: 'estado',
    label: 'Estado',
    align: 'left' as const,
    sortable: true,
    sortAccessor: (r: unknown) => getHistoryStatus(r as RentalListItem),
  },
  { key: 'actions', label: '', align: 'right' as const },
]

const goBack = () => router.push('/alquileres/propiedades')
const goToDetail = (item: RentalListItem) => router.push(`/alquileres/contratos/${item.id}`)

const getActions = (item: RentalListItem) => [
  { label: 'Ver detalle', icon: 'lucide:eye', onClick: () => goToDetail(item) },
]

const subtitle = computed(() => {
  const p = property.value
  if (!p) return 'Contratos de alquiler registrados para el inmueble'
  const district = p.district?.name ? `, ${p.district.name}` : ''
  return `${p.addressLine}${district}`
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="'Historial de alquileres' + (property?.code ? ` – ${property.code}` : '')"
      :subtitle="subtitle"
      back
      @back="goBack"
    />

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
            empty-text="Esta propiedad aún no tiene contratos de alquiler."
            :columns="tableColumns"
            :data="rentals"
            row-key="id"
            :loading="fetchingList"
          >
            <template #row="{ row }">
              <td class="py-3 px-4">
                <div class="flex items-center gap-3">
                  <AppIcon icon="lucide:file-text" :size="20" color="var(--color-text-muted)" class="shrink-0" />
                  <p class="font-medium text-gray-800 dark:text-white/90">
                    {{ (row as RentalListItem).code || '—' }}
                  </p>
                </div>
              </td>
              <td class="py-3 px-4">
                <span class="inline-flex items-center gap-1.5 text-sm text-gray-800 dark:text-white/90">
                  <AppIcon icon="lucide:user" :size="16" color="var(--color-text-muted)" class="shrink-0" />
                  {{ (row as RentalListItem).tenantName }}
                </span>
              </td>
              <td class="py-3 px-4">
                <p class="text-sm text-gray-800 dark:text-white/90">
                  {{ formatShortDate((row as RentalListItem).startDate) }} – {{ formatShortDate((row as RentalListItem).endDate) }}
                </p>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  {{ durationLabel(row as RentalListItem) }}
                </p>
              </td>
              <td class="py-3 px-4 text-sm text-gray-800 dark:text-white/90">
                {{ formatAmount((row as RentalListItem).monthlyAmount, (row as RentalListItem).currency) }}
              </td>
              <td class="py-3 px-4">
                <Badge :variant="statusBadgeVariant(getHistoryStatus(row as RentalListItem))">
                  {{ statusBadgeLabel(getHistoryStatus(row as RentalListItem)) }}
                </Badge>
              </td>
              <td class="py-3 px-4 text-right">
                <ActionsDropdown :items="filterActions(getActions(row as RentalListItem))" />
              </td>
            </template>
          </DataTable>
          <div class="border-t border-gray-200 dark:border-gray-800">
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
</template>
