<script setup lang="ts">
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import { produccionStatusMeta } from '../../../../presentation/constants/produccion-statuses'
import { produccionSalesRepositoryKey } from '../../application/ports/sales.port'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { produccionClientsRepositoryKey } from '../../../clientes/application/ports/clients.port'
import { produccionClientKeys } from '../../../clientes/presentation/composables/useClients'
import { useProduccionCatalogDetail } from '../../../catalogo/presentation/composables/useProduccionCatalog'
import {
  useProduccionDeliveriesList,
  useProduccionOrderStats,
  useProduccionOrdersList,
} from '../composables/useProduccionSales'
import { formatDate, ORDER_STATUS_OPTIONS } from '../labels'
import { weekRange } from '../../domain/order-rules'
import type {
  ListDeliveriesParams,
  ListOrdersParams,
  ProduccionOrderListItem,
  ProduccionOrderStatus,
} from '../../domain/sales.types'
import ProduccionPedidoFormModal from '../components/ProduccionPedidoFormModal.vue'
import { queryString } from '../../../../presentation/utils/route-query'
/**
 * Pedidos: KPIs compactos (activos, en producción, listos, por cobrar por moneda, entregas de la
 * semana) y listado con filtros. Admite `?clientId=`, `?furnitureId=` y `?new=1` (pedido directo).
 */

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const { options: currencyCatalogOptions } = useCurrencyCatalog()
const route = useRoute()
const router = useRouter()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const statusFilter = ref('')
const currencyFilter = ref('')
const overdueFilter = ref(false)
const clientFilter = ref(queryString(route.query.clientId))
const furnitureFilter = ref(queryString(route.query.furnitureId))
const page = ref(1)
const limit = ref(10)

watch(
  () => route.query.clientId,
  (v) => (clientFilter.value = queryString(v)),
)
watch(
  () => route.query.furnitureId,
  (v) => (furnitureFilter.value = queryString(v)),
)
watch(clientFilter, (v) => {
  if (v === queryString(route.query.clientId)) return
  const { clientId: _c, ...rest } = route.query
  void _c
  void router.replace({ query: v ? { ...rest, clientId: v } : rest })
})
watch([debouncedSearch, statusFilter, currencyFilter, overdueFilter, clientFilter, furnitureFilter], () => {
  page.value = 1
})

const baseFilters = computed<Omit<ListOrdersParams, 'page' | 'limit'>>(() => ({
  clientId: clientFilter.value || undefined,
  currency: (currencyFilter.value || undefined) as CurrencyCode | undefined,
  furnitureId: furnitureFilter.value || undefined,
}))
const listParams = computed<ListOrdersParams>(() => ({
  ...baseFilters.value,
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  status: (statusFilter.value || undefined) as ProduccionOrderStatus | undefined,
  overdue: overdueFilter.value || undefined,
}))

const { data: result, isFetching, isError, error, refetch } = useProduccionOrdersList(listParams)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)

// KPIs calculados en el servidor (`/produccion-orders/stats`)
const kpiQuery = useProduccionOrderStats()
const kpis = computed(() => ({
  active: kpiQuery.data.value?.active ?? 0,
  inProduction: kpiQuery.data.value?.inProduction ?? 0,
  ready: kpiQuery.data.value?.ready ?? 0,
  ordersWithBalance: kpiQuery.data.value?.ordersWithBalance ?? 0,
  pendingByCurrency: kpiQuery.data.value?.receivableByCurrency ?? [],
}))
/** Si `/stats` falla las tarjetas muestran «—» (nunca 0) y un aviso */
const kpiError = computed(() => kpiQuery.isError.value)
const kpiValue = (n: number) => (kpiError.value ? '—' : String(n))
const week = weekRange(toCalendarDateString())
const weekParams = computed<ListDeliveriesParams>(() => ({ page: 1, limit: 1, status: 'SCHEDULED', ...week }))
const { data: weekDeliveries, isPending: loadingWeek } = useProduccionDeliveriesList(weekParams)

// Clientes (filtro)
const clientsRepo = useService(produccionClientsRepositoryKey)
const { data: clients } = useQuery({
  queryKey: [...produccionClientKeys.all, 'quotation-client-options'],
  queryFn: () =>
    fetchAllPages(
      (p, l) => clientsRepo.getList({ applicationSlug: PRODUCCION_APP_SLUG, page: p, limit: l, isActive: true }),
      100,
    ),
  staleTime: 60_000,
})
const clientOptions = computed(() => [
  { value: '', label: 'Todos los clientes' },
  ...(clients.value ?? []).map((c) => ({ value: c.id, label: c.fullName, description: c.documentNumber })),
])
const currencyOptions = computed(() => [{ value: '', label: 'Todas las monedas' }, ...currencyCatalogOptions.value])

const { data: filterFurniture } = useProduccionCatalogDetail(furnitureFilter)
function clearFurniture() {
  const { furnitureId: _f, ...rest } = route.query
  void _f
  furnitureFilter.value = ''
  void router.replace({ query: rest })
}

const activeFilterCount = computed(
  () =>
    (statusFilter.value ? 1 : 0) +
    (currencyFilter.value ? 1 : 0) +
    (clientFilter.value ? 1 : 0) +
    (overdueFilter.value ? 1 : 0),
)
function clearFilters() {
  statusFilter.value = ''
  currencyFilter.value = ''
  clientFilter.value = ''
  overdueFilter.value = false
}

const columns = [
  { key: 'code', label: 'Pedido', align: 'left' as const },
  { key: 'clientName', label: 'Cliente', align: 'left' as const },
  { key: 'promisedDeliveryAt', label: 'Compromiso', help: 'Fecha de entrega prometida al cliente. Sale en rojo si ya pasó y el pedido no se entregó.', align: 'left' as const },
  { key: 'total', label: 'Total', align: 'left' as const },
  { key: 'paidPercent', label: 'Cobrado', help: 'Parte del total ya pagada por el cliente, descontando devoluciones.', align: 'left' as const },
  { key: 'workOrder', label: 'OT', help: 'Orden de trabajo del taller que fabrica este pedido y su estado.', align: 'left' as const },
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

const goDetail = (id: string, tab?: string) =>
  router.push({ name: 'produccion-ventas-pedido-detalle', params: { id }, query: tab ? { tab } : {} })
const goWorkOrder = (id: string) => router.push({ name: 'produccion-ot-detalle', params: { id } })

// Alta (modal) — también con ?new=1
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
const onCreated = (o: { id: string }) => void goDetail(o.id, 'resumen')

const getActions = (r: ProduccionOrderListItem) => [
  { label: 'Ver', icon: 'lucide:eye', onClick: () => void goDetail(r.id) },
  { label: 'Ver pagos', icon: 'lucide:wallet', onClick: () => void goDetail(r.id, 'pagos') },
  { label: 'Ver entregas', icon: 'lucide:truck', onClick: () => void goDetail(r.id, 'entregas') },
  ...(r.workOrderId
    ? [{ label: 'Ver OT', icon: 'lucide:hammer', onClick: () => void goWorkOrder(r.workOrderId!) }]
    : []),
]

const paidBar = (p: number) => `${Math.max(0, Math.min(100, p))}%`
const asRow = (r: unknown) => r as ProduccionOrderListItem

const salesRepo = useService(produccionSalesRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((page, limit) => salesRepo.listOrders({ ...listParams.value, page, limit }))
  await exportToExcel({
    fileName: `produccion_pedidos_${toCalendarDateString()}`,
    sheetName: 'Pedidos',
    columns: [
      { header: 'Código', key: 'code', width: 16 },
      { header: 'Cliente', key: 'clientName', width: 30 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Compromiso', key: 'promisedDeliveryAt', width: 14 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Total', key: 'total', width: 14 },
      { header: 'Cobrado', key: 'paid', width: 14 },
      { header: 'Pendiente', key: 'pending', width: 14 },
      { header: 'OT', key: 'workOrderCode', width: 14 },
    ],
    rows: all.map((r) => ({
      code: r.code,
      clientName: r.clientName,
      status: produccionStatusMeta('order', r.status).label,
      promisedDeliveryAt: formatDate(r.promisedDeliveryAt),
      currency: r.currency,
      total: r.total,
      paid: r.paid,
      pending: r.pending,
      workOrderCode: r.workOrderCode ?? '',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Pedidos" subtitle="Pedidos de clientes: cobros, materiales, producción y entregas.">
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
            Nuevo pedido
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Activos" help="Pedidos pendientes, confirmados, en producción o listos. No cuenta entregados ni cancelados." :value="kpiValue(kpis.active)" :subtitle="kpiError ? 'No se pudo cargar' : `${kpis.inProduction} en producción`" :loading="kpiQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:shopping-bag" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Listos" help="Pedidos con estado «Listo»: ya fabricados y esperando su entrega." :value="kpiValue(kpis.ready)" :subtitle="kpiError ? 'No se pudo cargar' : 'por entregar'" :loading="kpiQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard title="Por cobrar" help="Lo que los clientes aún deben (total menos pagos, descontando devoluciones). Incluye pedidos entregados con saldo; no los cancelados." :amounts="kpis.pendingByCurrency" :subtitle="`${kpis.ordersWithBalance} pedidos con saldo`" :loading="kpiQuery.isPending.value" :error="kpiError">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
      <StatsCard compact title="Entregas de la semana" help="Entregas programadas para esta semana que aún no se marcan como entregadas." :value="String(weekDeliveries?.total ?? 0)" subtitle="programadas" :loading="loadingWeek">
        <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
      </StatsCard>
    </div>

    <div
      v-if="furnitureFilter"
      class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300"
    >
      <AppIcon icon="lucide:armchair" :size="16" />
      <span>
        Pedidos con el mueble
        <strong>{{ filterFurniture ? `${filterFurniture.code} · ${filterFurniture.name}` : '…' }}</strong>
      </span>
      <BaseButton variant="ghost" size="sm" class="ml-auto" @click="clearFurniture">Quitar filtro</BaseButton>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="rows" :loading="isFetching" empty-text="No hay pedidos con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por código o cliente…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.pedidos.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <FormSelect
                  :model-value="statusFilter"
                  label="Estado"
                  :options="ORDER_STATUS_OPTIONS"
                  @update:model-value="statusFilter = ($event as string | null) ?? ''"
                />
                <FormSelect
                  :model-value="currencyFilter"
                  label="Moneda"
                  :options="currencyOptions"
                  @update:model-value="currencyFilter = ($event as string | null) ?? ''"
                />
                <FormCombobox v-model="clientFilter" label="Cliente" :options="clientOptions" placeholder="Todos los clientes" />
                <FormCheckbox v-model="overdueFilter" label="Solo atrasados" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ asRow(row).code }}</span>
                <ProduccionStatusBadge kind="order" :status="asRow(row).status" />
              </button>
            </td>
            <td class="px-4 py-3 text-sm text-gray-800 dark:text-white/90">{{ asRow(row).clientName }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">
              <span :class="asRow(row).isOverdue ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-600 dark:text-gray-400'">
                {{ formatDate(asRow(row).promisedDeliveryAt) }}
              </span>
              <span v-if="asRow(row).isOverdue" class="block text-xs text-error-500">Atrasado</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-sm font-medium tabular-nums">{{ format(asRow(row).total, asRow(row).currency) }}</td>
            <td class="px-4 py-3 text-sm">
              <div class="flex w-28 flex-col gap-1">
                <span class="text-xs tabular-nums text-gray-600 dark:text-gray-400">{{ asRow(row).paidPercent.toFixed(0) }} %</span>
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                  <div class="h-full rounded-full bg-brand-500" :style="{ width: paidBar(asRow(row).paidPercent) }" />
                </div>
              </div>
            </td>
            <td class="px-4 py-3 text-sm">
              <button
                v-if="asRow(row).workOrderId"
                type="button"
                class="flex flex-col items-start gap-1 text-left"
                @click="goWorkOrder(asRow(row).workOrderId!)"
              >
                <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90">{{ asRow(row).workOrderCode }}</span>
                <ProduccionStatusBadge v-if="asRow(row).workOrderStatus" kind="workOrder" :status="asRow(row).workOrderStatus!" />
              </button>
              <span v-else class="text-gray-400">—</span>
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

    <ProduccionPedidoFormModal v-model:open="showNew" :default-client-id="clientFilter || null" @created="onCreated" />
  </div>
</template>
