<script setup lang="ts">
import { produccionStatusMeta } from '../../../../presentation/constants/produccion-statuses'
import { produccionSalesRepositoryKey } from '../../application/ports/sales.port'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { useService } from '@shared/presentation/di/services'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useDeliveryMutations, useProduccionDeliveriesList, useProduccionOrdersAll } from '../composables/useProduccionSales'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { DELIVERY_STATUS_OPTIONS, DELIVERY_TYPE_LABELS, formatDate, formatDateTime } from '../labels'
import type {
  ListDeliveriesParams,
  ProduccionDeliveryListItem,
  ProduccionDeliveryStatus,
} from '../../domain/sales.types'
import ProduccionEntregaFormModal from '../components/ProduccionEntregaFormModal.vue'
import { queryString } from '../../../../presentation/utils/route-query'
/**
 * Entregas: KPIs (programadas, de hoy, atrasadas) y listado con filtros de estado, atraso, rango de
 * fechas y pedido. `?orderId=` filtra por pedido; `?new=1` abre el modal de programación.
 */

const { canWrite, filterActions } = useApplicationAccess('produccion')
const route = useRoute()
const router = useRouter()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const statusFilter = ref('')
const overdueFilter = ref(false)
const fromFilter = ref('')
const toFilter = ref('')
const orderFilter = ref(queryString(route.query.orderId))
const page = ref(1)
const limit = ref(10)

watch(
  () => route.query.orderId,
  (v) => (orderFilter.value = queryString(v)),
)
watch(orderFilter, (v) => {
  if (v === queryString(route.query.orderId)) return
  const { orderId: _o, ...rest } = route.query
  void _o
  void router.replace({ query: v ? { ...rest, orderId: v } : rest })
})
watch([debouncedSearch, statusFilter, overdueFilter, fromFilter, toFilter, orderFilter], () => {
  page.value = 1
})

const listParams = computed<ListDeliveriesParams>(() => ({
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  status: (statusFilter.value || undefined) as ProduccionDeliveryStatus | undefined,
  overdue: overdueFilter.value || undefined,
  from: fromFilter.value || undefined,
  to: toFilter.value || undefined,
  orderId: orderFilter.value || undefined,
}))
const { data: result, isFetching, isError, error, refetch } = useProduccionDeliveriesList(listParams)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)

// KPIs: tres conteos del backend (limit 1 → solo `total`)
const today = toCalendarDateString()
const scheduledQ = useProduccionDeliveriesList(computed(() => ({ page: 1, limit: 1, status: 'SCHEDULED' as const })))
const todayQ = useProduccionDeliveriesList(
  computed(() => ({ page: 1, limit: 1, status: 'SCHEDULED' as const, from: today, to: today })),
)
const overdueQ = useProduccionDeliveriesList(computed(() => ({ page: 1, limit: 1, overdue: true })))

// Pedidos (filtro)
const { data: orders } = useProduccionOrdersAll(ref({}))
const orderOptions = computed(() => [
  { value: '', label: 'Todos los pedidos' },
  ...(orders.value ?? []).map((o) => ({ value: o.id, label: `${o.code} · ${o.clientName}` })),
])

const activeFilterCount = computed(
  () =>
    (statusFilter.value ? 1 : 0) +
    (overdueFilter.value ? 1 : 0) +
    (fromFilter.value || toFilter.value ? 1 : 0) +
    (orderFilter.value ? 1 : 0),
)
function clearFilters() {
  statusFilter.value = ''
  overdueFilter.value = false
  fromFilter.value = ''
  toFilter.value = ''
  orderFilter.value = ''
}

const columns = [
  { key: 'code', label: 'Entrega', align: 'left' as const },
  { key: 'orderCode', label: 'Pedido', align: 'left' as const },
  { key: 'clientName', label: 'Cliente', align: 'left' as const },
  { key: 'deliveryType', label: 'Tipo', align: 'left' as const },
  { key: 'scheduledAt', label: 'Programada', help: 'Fecha en que se planea entregar o que el cliente recoja.', align: 'left' as const },
  { key: 'linesSummary', label: 'Muebles', align: 'left' as const },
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

const goDetail = (id: string) => router.push({ name: 'produccion-ventas-entrega-detalle', params: { id } })
const goOrder = (id: string) => router.push({ name: 'produccion-ventas-pedido-detalle', params: { id } })

// Acciones por fila: «Marcar entregada» abre el modal en la ficha (necesita el detalle completo)
const { cancel: cancelDelivery } = useDeliveryMutations()
async function doCancel(r: ProduccionDeliveryListItem) {
  const ok = await markapAlert.confirmDanger({
    title: `¿Cancelar la entrega ${r.code}?`,
    text: 'Las cantidades vuelven a quedar pendientes en el pedido.',
    confirmText: 'Cancelar entrega',
    cancelText: 'Volver',
  })
  if (!ok) return
  try {
    await cancelDelivery.mutateAsync(r.id)
    void markapAlert.toast.success('Entrega cancelada')
  } catch {
    void 0
  }
}
const getActions = (r: ProduccionDeliveryListItem) => [
  { label: 'Ver', icon: 'lucide:eye', onClick: () => void goDetail(r.id) },
  { label: 'Ver pedido', icon: 'lucide:shopping-bag', onClick: () => void goOrder(r.orderId) },
  ...(r.status === 'SCHEDULED'
    ? [
        {
          label: 'Marcar entregada',
          icon: 'lucide:package-check',
          onClick: () => void router.push({ name: 'produccion-ventas-entrega-detalle', params: { id: r.id }, query: { mark: '1' } }),
        },
        { label: 'Cancelar', icon: 'lucide:circle-x', danger: true, onClick: () => void doCancel(r) },
      ]
    : []),
]

const showNew = ref(false)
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

const asRow = (r: unknown) => r as ProduccionDeliveryListItem

const deliveredQ = useProduccionDeliveriesList(computed(() => ({ page: 1, limit: 1, status: 'DELIVERED' as const })))

const salesRepo = useService(produccionSalesRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((page, limit) => salesRepo.listDeliveries({ ...listParams.value, page, limit }))
  await exportToExcel({
    fileName: `produccion_entregas_${toCalendarDateString()}`,
    sheetName: 'Entregas',
    columns: [
      { header: 'Código', key: 'code', width: 16 },
      { header: 'Pedido', key: 'orderCode', width: 16 },
      { header: 'Cliente', key: 'clientName', width: 30 },
      { header: 'Tipo', key: 'deliveryType', width: 16 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Programada', key: 'scheduledAt', width: 14 },
      { header: 'Entregada', key: 'deliveredAt', width: 14 },
      { header: 'Dirección', key: 'address', width: 32 },
      { header: 'Muebles', key: 'linesSummary', width: 36 },
    ],
    rows: all.map((r) => ({
      code: r.code,
      orderCode: r.orderCode,
      clientName: r.clientName,
      deliveryType: DELIVERY_TYPE_LABELS[r.deliveryType] ?? r.deliveryType,
      status: produccionStatusMeta('delivery', r.status).label,
      scheduledAt: formatDateTime(r.scheduledAt),
      deliveredAt: formatDateTime(r.deliveredAt),
      address: r.address ?? '',
      linesSummary: r.linesSummary,
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Entregas" subtitle="Programación y confirmación de entregas, totales o parciales.">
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
          <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="showNew = true">
            <AppIcon icon="lucide:plus" :size="18" />
            Programar entrega
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Programadas" help="Entregas pendientes de realizar, de cualquier fecha." :value="String(scheduledQ.data.value?.total ?? 0)" :loading="scheduledQ.isPending.value">
        <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="De hoy" :value="String(todayQ.data.value?.total ?? 0)" :subtitle="formatDate(today)" :loading="todayQ.isPending.value">
        <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Atrasadas" help="Entregas que siguen programadas aunque su fecha ya pasó. Márcalas como entregadas o reprográmalas." :value="String(overdueQ.data.value?.total ?? 0)" subtitle="programadas vencidas" :loading="overdueQ.isPending.value">
        <template #icon><AppIcon icon="lucide:alarm-clock" :size="20" :class="(overdueQ.data.value?.total ?? 0) > 0 ? 'text-error-500' : ''" /></template>
      </StatsCard>
      <StatsCard compact title="Entregadas" :value="String(deliveredQ.data.value?.total ?? 0)" subtitle="total histórico" :loading="deliveredQ.isPending.value">
        <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="rows" :loading="isFetching" empty-text="No hay entregas con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por código, pedido o cliente…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.entregas.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <FormSelect
                  :model-value="statusFilter"
                  label="Estado"
                  :options="DELIVERY_STATUS_OPTIONS"
                  @update:model-value="statusFilter = ($event as string | null) ?? ''"
                />
                <FormInput v-model="fromFilter" type="date" label="Desde" />
                <FormInput v-model="toFilter" type="date" label="Hasta" />
                <FormCombobox v-model="orderFilter" label="Pedido" :options="orderOptions" placeholder="Todos los pedidos" />
                <FormCheckbox v-model="overdueFilter" label="Solo atrasadas" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ asRow(row).code }}</span>
                <ProduccionStatusBadge kind="delivery" :status="asRow(row).status" />
              </button>
            </td>
            <td class="px-4 py-3 text-sm">
              <BaseButton variant="link" size="sm" @click="goOrder(asRow(row).orderId)">{{ asRow(row).orderCode }}</BaseButton>
            </td>
            <td class="px-4 py-3 text-sm text-gray-800 dark:text-white/90">{{ asRow(row).clientName }}</td>
            <td class="px-4 py-3 text-sm">{{ DELIVERY_TYPE_LABELS[asRow(row).deliveryType] ?? asRow(row).deliveryType }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">
              <span :class="asRow(row).isOverdue ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-600 dark:text-gray-400'">
                {{ formatDateTime(asRow(row).status === 'DELIVERED' ? asRow(row).deliveredAt : asRow(row).scheduledAt) }}
              </span>
              <span v-if="asRow(row).isOverdue" class="block text-xs text-error-500">Atrasada</span>
              <span v-else-if="asRow(row).status === 'DELIVERED'" class="block text-xs text-gray-500">entregada</span>
            </td>
            <td class="max-w-72 truncate px-4 py-3 text-sm text-gray-600 dark:text-gray-400" :title="asRow(row).linesSummary">
              {{ asRow(row).linesSummary }}
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="filterActions(getActions(asRow(row)))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionEntregaFormModal v-model:open="showNew" :order-id="orderFilter || null" @saved="(d) => goDetail(d.id)" />
  </div>
</template>
