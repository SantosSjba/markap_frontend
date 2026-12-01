<script setup lang="ts">
import ProduccionCurrencyStatsCard from '../../../../presentation/components/ProduccionCurrencyStatsCard.vue'
import { produccionStatusMeta } from '../../../../presentation/constants/produccion-statuses'
import { produccionSalesRepositoryKey } from '../../application/ports/sales.port'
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
import Badge from '@shared/presentation/components/ui/Badge.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionCatalogDetail } from '../../../catalogo/presentation/composables/useProduccionCatalog'
import {
  useOpenProduccionQuotationPdf,
  useProduccionQuotationStats,
  useProduccionQuotationsList,
  useQuotationMutations,
} from '../composables/useProduccionSales'
import { formatDate, QUOTATION_STATUS_OPTIONS } from '../labels'
import type {
  ListQuotationsParams,
  ProduccionQuotationListItem,
  ProduccionQuotationStatus,
} from '../../domain/sales.types'
import ProduccionCotizacionFormModal from '../components/ProduccionCotizacionFormModal.vue'
import { useProduccionActiveClients } from '../../../../presentation/composables/useProduccionEntityOptions'
import { queryString } from '../../../../presentation/utils/route-query'
/**
 * Cotizaciones: KPIs compactos (abiertas, enviadas, aceptadas del mes, tasa de aceptación y monto
 * en cartera por moneda) y listado con filtros. Admite `?clientId=`, `?furnitureId=` y `?new=1`.
 */

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const { options: currencyCatalogOptions } = useCurrencyCatalog()
const route = useRoute()
const router = useRouter()
const openPdf = useOpenProduccionQuotationPdf()
const { newVersion, remove } = useQuotationMutations()

const ITEMS = 10
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const statusFilter = ref('')
const currencyFilter = ref('')
const clientFilter = ref(queryString(route.query.clientId))
const furnitureFilter = ref(queryString(route.query.furnitureId))
const page = ref(1)
const limit = ref(ITEMS)

watch(
  () => route.query.clientId,
  (v) => (clientFilter.value = queryString(v)),
)
watch(
  () => route.query.furnitureId,
  (v) => (furnitureFilter.value = queryString(v)),
)
// El filtro de cliente queda en la URL (enlaces desde la ficha del cliente)
watch(clientFilter, (v) => {
  if (v === queryString(route.query.clientId)) return
  const { clientId: _c, ...rest } = route.query
  void _c
  void router.replace({ query: v ? { ...rest, clientId: v } : rest })
})
watch([debouncedSearch, statusFilter, currencyFilter, clientFilter, furnitureFilter], () => {
  page.value = 1
})

const baseFilters = computed<Omit<ListQuotationsParams, 'page' | 'limit'>>(() => ({
  clientId: clientFilter.value || undefined,
  currency: (currencyFilter.value || undefined) as CurrencyCode | undefined,
  furnitureId: furnitureFilter.value || undefined,
}))
const listParams = computed<ListQuotationsParams>(() => ({
  ...baseFilters.value,
  page: page.value,
  limit: limit.value,
  search: debouncedSearch.value.trim() || undefined,
  status: (statusFilter.value || undefined) as ProduccionQuotationStatus | undefined,
}))

const { data: result, isFetching, isError, error, refetch } = useProduccionQuotationsList(listParams)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)

// KPIs calculados en el servidor (`/produccion-quotations/stats`, mes actual de Lima)
const kpiQuery = useProduccionQuotationStats()
const kpis = computed(() => ({
  open: kpiQuery.data.value?.open ?? 0,
  sent: kpiQuery.data.value?.sent ?? 0,
  acceptedThisMonth: kpiQuery.data.value?.acceptedInRange ?? 0,
  acceptanceRate: kpiQuery.data.value?.acceptanceRate ?? null,
  portfolioByCurrency: kpiQuery.data.value?.portfolioByCurrency ?? [],
}))
/** Si `/stats` falla las tarjetas muestran «—» (nunca 0) y un aviso */
const kpiError = computed(() => kpiQuery.isError.value)
const kpiValue = (n: number) => (kpiError.value ? '—' : String(n))

// Clientes (filtro)
const { data: clients } = useProduccionActiveClients()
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
  () => (statusFilter.value ? 1 : 0) + (currencyFilter.value ? 1 : 0) + (clientFilter.value ? 1 : 0),
)
function clearFilters() {
  statusFilter.value = ''
  currencyFilter.value = ''
  clientFilter.value = ''
}

const columns = [
  { key: 'code', label: 'Cotización', align: 'left' as const },
  { key: 'clientName', label: 'Cliente', align: 'left' as const },
  { key: 'linesCount', label: 'Líneas', help: 'Cantidad de líneas (muebles distintos) de la cotización.', align: 'left' as const },
  { key: 'total', label: 'Total', help: 'Total a cobrar, con IGV si la cotización lo incluye.', align: 'left' as const },
  { key: 'validUntil', label: 'Vigencia', help: 'Fecha hasta la que vale la cotización. Si pasó y sigue enviada, sale «vencida».', align: 'left' as const },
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
  router.push({ name: 'produccion-ventas-cotizacion-detalle', params: { id }, query: tab ? { tab } : {} })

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
function onCreated(q: { id: string }) {
  void goDetail(q.id, 'lineas')
}

const canNewVersion = (r: ProduccionQuotationListItem) =>
  r.status === 'SENT' || r.status === 'EXPIRED' || r.status === 'REJECTED'

async function doNewVersion(r: ProduccionQuotationListItem) {
  const ok = await markapAlert.confirm({
    title: '¿Crear nueva versión?',
    text: `Se copiará ${r.code} como un borrador nuevo con sus líneas.`,
    confirmText: 'Crear versión',
  })
  if (!ok) return
  try {
    const created = await newVersion.mutateAsync(r.id)
    void markapAlert.toast.success(`Versión ${created.code} creada`)
    void goDetail(created.id, 'lineas')
  } catch {
    void 0
  }
}

async function doDelete(r: ProduccionQuotationListItem) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar borrador?',
    text: `${r.code} — ${r.clientName}`,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(r.id)
    void markapAlert.toast.success('Cotización eliminada')
  } catch {
    void 0
  }
}

const getActions = (r: ProduccionQuotationListItem) => [
  { label: 'Ver', icon: 'lucide:eye', onClick: () => void goDetail(r.id) },
  ...(canNewVersion(r)
    ? [{ label: 'Nueva versión', icon: 'lucide:copy-plus', onClick: () => void doNewVersion(r) }]
    : []),
  { label: 'Descargar PDF', icon: 'lucide:file-down', onClick: () => void openPdf(r.id) },
  ...(r.status === 'DRAFT'
    ? [{ label: 'Eliminar', icon: 'lucide:trash-2', danger: true, separator: true, onClick: () => void doDelete(r) }]
    : []),
]

const asRow = (r: unknown) => r as ProduccionQuotationListItem

const salesRepo = useService(produccionSalesRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((page, limit) => salesRepo.listQuotations({ ...listParams.value, page, limit }))
  await exportToExcel({
    fileName: `produccion_cotizaciones_${toCalendarDateString()}`,
    sheetName: 'Cotizaciones',
    columns: [
      { header: 'Código', key: 'code', width: 18 },
      { header: 'Versión', key: 'version', width: 10 },
      { header: 'Cliente', key: 'clientName', width: 30 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Líneas', key: 'linesCount', width: 10 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Total', key: 'total', width: 14 },
      { header: 'Vigencia', key: 'validUntil', width: 14 },
    ],
    rows: all.map((r) => ({
      code: r.code,
      version: r.version,
      clientName: r.clientName,
      status: produccionStatusMeta('quotation', r.status).label,
      linesCount: r.linesCount,
      currency: r.currency,
      total: r.total,
      validUntil: formatDate(r.validUntil),
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Cotizaciones" subtitle="Propuestas para clientes: borrador, envío, aceptación y versiones.">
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
            Nueva cotización
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Abiertas" help="Cotizaciones en borrador o enviadas que todavía no vencen." :value="kpiValue(kpis.open)" :subtitle="kpiError ? 'No se pudo cargar' : 'borrador y enviadas'" :loading="kpiQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:file-pen-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Enviadas" help="Cotizaciones enviadas al cliente que siguen dentro de su fecha de vigencia." :value="kpiValue(kpis.sent)" :subtitle="kpiError ? 'No se pudo cargar' : 'vigentes'" :loading="kpiQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:send" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Aceptadas este mes" help="Aceptadas en el mes. La tasa compara aceptadas contra aceptadas + rechazadas; una versión reemplazada no cuenta como rechazo."
        :value="kpiValue(kpis.acceptedThisMonth)"
        :subtitle="kpiError ? 'No se pudo cargar' : kpis.acceptanceRate == null ? 'sin decisiones' : `tasa ${kpis.acceptanceRate.toFixed(0)} %`"
        :loading="kpiQuery.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
      </StatsCard>
      <ProduccionCurrencyStatsCard title="En cartera" help="Suma de los totales (con IGV) de las cotizaciones abiertas: lo que podría venderse si el cliente acepta." :amounts="kpis.portfolioByCurrency" subtitle="abiertas" :loading="kpiQuery.isPending.value" :error="kpiError">
        <template #icon><AppIcon icon="lucide:banknote" :size="20" /></template>
      </ProduccionCurrencyStatsCard>
    </div>

    <div
      v-if="furnitureFilter"
      class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-700 dark:border-gray-800 dark:bg-white/3 dark:text-gray-300"
    >
      <AppIcon icon="lucide:armchair" :size="16" />
      <span>
        Cotizaciones con el mueble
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
        <DataTable :columns="columns" :data="rows" :loading="isFetching" empty-text="No hay cotizaciones con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por código o cliente…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.cotizaciones.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
                <FormSelect
                  :model-value="statusFilter"
                  label="Estado"
                  :options="QUOTATION_STATUS_OPTIONS"
                  @update:model-value="statusFilter = ($event as string | null) ?? ''"
                />
                <FormSelect
                  :model-value="currencyFilter"
                  label="Moneda"
                  :options="currencyOptions"
                  @update:model-value="currencyFilter = ($event as string | null) ?? ''"
                />
                <FormCombobox v-model="clientFilter" label="Cliente" :options="clientOptions" placeholder="Todos los clientes" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="flex items-center gap-2">
                  <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ asRow(row).code }}</span>
                  <Badge v-if="asRow(row).version > 1" variant="primary">V{{ asRow(row).version }}</Badge>
                </span>
                <ProduccionStatusBadge kind="quotation" :status="asRow(row).status" />
              </button>
            </td>
            <td class="px-4 py-3 text-sm text-gray-800 dark:text-white/90">{{ asRow(row).clientName }}</td>
            <td class="px-4 py-3 text-sm tabular-nums">{{ asRow(row).linesCount }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm font-medium tabular-nums">{{ format(asRow(row).total, asRow(row).currency) }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-sm">
              <span :class="asRow(row).isExpired ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-600 dark:text-gray-400'">
                {{ formatDate(asRow(row).validUntil) }}
              </span>
              <span v-if="asRow(row).isExpired" class="block text-xs text-error-500">vencida</span>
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

    <ProduccionCotizacionFormModal v-model:open="showNew" :default-client-id="clientFilter || null" @created="onCreated" />
  </div>
</template>
