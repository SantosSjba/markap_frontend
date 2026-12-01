<script setup lang="ts">
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import { produccionStatusMeta } from '../../../../presentation/constants/produccion-statuses'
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
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type { CurrencyCode } from '@shared/utils/money'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { usePurchaseOrderMutations, useProduccionPurchaseOrderStats, useProduccionPurchaseOrdersList } from '../composables/useProduccionPurchases'
import { formatDate, PO_STATUS_OPTIONS } from '../labels'
import type {
  ListPurchaseOrdersParams,
  ProduccionPurchaseOrderDetail,
  ProduccionPurchaseOrderListItem,
} from '../../domain/purchases.types'
import ProduccionOrdenCompraFormModal from '../components/ProduccionOrdenCompraFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const { options: currencyOptions } = useCurrencyCatalog()
const router = useRouter()
const route = useRoute()

const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const statusFilter = ref('')
const currencyFilter = ref('')
const page = ref(1)
const limit = ref(10)

const listParams = computed<ListPurchaseOrdersParams>(() => ({
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  status: (statusFilter.value || undefined) as ListPurchaseOrdersParams['status'],
  currency: (currencyFilter.value || undefined) as CurrencyCode | undefined,
}))
watch([debouncedSearch, statusFilter, currencyFilter], () => {
  page.value = 1
})
const { data: result, isFetching, isError, error, refetch } = useProduccionPurchaseOrdersList(listParams)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)
const activeFilterCount = computed(() => (statusFilter.value ? 1 : 0) + (currencyFilter.value ? 1 : 0))
function clearFilters() {
  statusFilter.value = ''
  currencyFilter.value = ''
}

// KPIs calculados en el servidor (`/produccion-purchase-orders/stats`, mes actual de Lima)
const { data: stats, isPending: loadingStats, isError: statsError } = useProduccionPurchaseOrderStats()
/** Si `/stats` falla las tarjetas muestran «—» (nunca 0) y un aviso */
const kpiValue = (n: number) => (statsError.value ? '—' : String(n))
const kpi = computed(() => ({
  drafts: stats.value?.byStatus.DRAFT ?? 0,
  sent: stats.value?.byStatus.SENT ?? 0,
  toReceive: stats.value?.open ?? 0,
  receivedThisMonth: stats.value?.receivedInMonth ?? 0,
  amounts: stats.value?.pendingToReceiveByCurrency ?? [],
}))

const columns = [
  { key: 'code', label: 'Orden', align: 'left' as const },
  { key: 'supplierName', label: 'Proveedor', align: 'left' as const },
  { key: 'status', label: 'Estado', align: 'left' as const },
  { key: 'orderedAt', label: 'Fecha', align: 'left' as const },
  { key: 'expectedAt', label: 'Entrega esperada', align: 'left' as const },
  { key: 'total', label: 'Total', align: 'right' as const },
  { key: 'actions', label: '', align: 'right' as const },
]

// Acciones por fila: mismos flujos que la ficha (la recepción por líneas se abre en la ficha)
const { send, cancel } = usePurchaseOrderMutations()
async function doSend(r: ProduccionPurchaseOrderListItem) {
  const ok = await markapAlert.confirm({
    title: `¿Enviar ${r.code} al proveedor?`,
    text: 'La orden pasará a estado Enviada y ya no podrá editarse.',
    confirmText: 'Enviar',
  })
  if (!ok) return
  try {
    await send.mutateAsync(r.id)
  } catch {
    void 0
  }
}
async function doCancel(r: ProduccionPurchaseOrderListItem) {
  const ok = await markapAlert.confirmDanger({ title: `¿Cancelar la orden ${r.code}?`, confirmText: 'Cancelar orden' })
  if (!ok) return
  try {
    await cancel.mutateAsync(r.id)
  } catch {
    void 0
  }
}
const getActions = (r: ProduccionPurchaseOrderListItem) => [
  { label: 'Ver', icon: 'lucide:eye', onClick: () => void goDetail(r) },
  ...(r.status === 'DRAFT' ? [{ label: 'Enviar', icon: 'lucide:send', onClick: () => void doSend(r) }] : []),
  ...(['SENT', 'PARTIAL'].includes(r.status)
    ? [{ label: 'Recibir', icon: 'lucide:package-check', onClick: () => void router.push({ path: `${PRODUCCION_BASE_PATH}/compras/ordenes/${r.id}`, query: { receive: '1' } }) }]
    : []),
  ...(['DRAFT', 'SENT'].includes(r.status)
    ? [{ label: 'Cancelar', icon: 'lucide:ban', danger: true, onClick: () => void doCancel(r) }]
    : []),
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

const goDetail = (r: { id: string }) => router.push(`${PRODUCCION_BASE_PATH}/compras/ordenes/${r.id}`)

// Alta (modal de cabecera) — también con ?new=1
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
function onCreated(order: ProduccionPurchaseOrderDetail) {
  void goDetail(order)
}

const purchasesRepo = useService(produccionPurchasesRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((page, limit) => purchasesRepo.listPurchaseOrders({ ...listParams.value, page, limit }))
  await exportToExcel({
    fileName: `produccion_ordenes_compra_${toCalendarDateString()}`,
    sheetName: 'Órdenes de compra',
    columns: [
      { header: 'Código', key: 'code', width: 16 },
      { header: 'Proveedor', key: 'supplierName', width: 30 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Fecha', key: 'orderedAt', width: 14 },
      { header: 'Entrega esperada', key: 'expectedAt', width: 16 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Total', key: 'totalAmount', width: 14 },
    ],
    rows: all.map((r) => ({
      code: r.code,
      supplierName: r.supplierName,
      status: produccionStatusMeta('purchaseOrder', r.status).label,
      orderedAt: formatDate(r.orderedAt),
      expectedAt: formatDate(r.expectedAt),
      currency: r.currency,
      totalAmount: r.totalAmount,
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Órdenes de compra" subtitle="Pedidos a proveedores; al recibir se actualiza el inventario.">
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
            Nueva OC
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Borradores" :value="kpiValue(kpi.drafts)" :subtitle="statsError ? 'No se pudo cargar' : `${kpi.sent} enviadas`" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:file-pen" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Por recibir" help="Órdenes enviadas al proveedor o recibidas en parte, que aún esperan material." :value="kpiValue(kpi.toReceive)" :subtitle="statsError ? 'No se pudo cargar' : 'enviadas y parciales'" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:truck" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Recibidas del mes" help="Órdenes con al menos una recepción de material en el mes." :value="kpiValue(kpi.receivedThisMonth)" :subtitle="statsError ? 'No se pudo cargar' : 'con recepción en el mes'" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard title="Monto por recibir" help="Valor de lo que falta llegar de las órdenes enviadas o parciales, con IGV si la orden lo incluye." :amounts="kpi.amounts" subtitle="enviadas y parciales" :loading="loadingStats" :error="statsError">
        <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable empty-text="Sin órdenes de compra." :columns="columns" :data="rows" row-key="id" :loading="isFetching">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar código o proveedor…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.ordenes-compra.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <FormSelect
                  v-model="statusFilter"
                  label="Estado"
                  help="Borrador: aún se edita. Enviada: espera llegada. Recibida parcial: llegó una parte. Recibida: llegó todo."
                  :options="[{ value: '', label: 'Todos los estados' }, ...PO_STATUS_OPTIONS.filter((o) => o.value).map((o) => ({ value: o.value, label: o.label }))]"
                />
                <FormSelect
                  v-model="currencyFilter"
                  label="Moneda"
                  :options="[{ value: '', label: 'Todas las monedas' }, ...currencyOptions]"
                />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="font-mono text-sm font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400" @click="goDetail(row as ProduccionPurchaseOrderListItem)">
                {{ (row as ProduccionPurchaseOrderListItem).code }}
              </button>
            </td>
            <td class="px-4 py-3 text-sm">{{ (row as ProduccionPurchaseOrderListItem).supplierName }}</td>
            <td class="px-4 py-3"><ProduccionStatusBadge kind="purchaseOrder" :status="(row as ProduccionPurchaseOrderListItem).status" /></td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDate((row as ProduccionPurchaseOrderListItem).orderedAt) }}</td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDate((row as ProduccionPurchaseOrderListItem).expectedAt) }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">
              {{ format((row as ProduccionPurchaseOrderListItem).total, (row as ProduccionPurchaseOrderListItem).currency) }}
            </td>
            <td class="px-4 py-3 text-right">
              <ActionsDropdown :items="filterActions(getActions(row as ProduccionPurchaseOrderListItem))" />
            </td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="page = $event" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ProduccionOrdenCompraFormModal v-model:open="showNew" @created="onCreated" />
  </div>
</template>
