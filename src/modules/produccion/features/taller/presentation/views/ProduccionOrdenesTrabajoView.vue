<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { addDaysToIsoDate } from '../../../ventas/domain/quotation-rules'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { produccionStatusMeta } from '../../../../presentation/constants/produccion-statuses'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import { produccionWorkOrdersRepositoryKey } from '../../application/ports/work-orders.port'
import {
  produccionWorkOrdersKeys,
  useProduccionWorkOrdersList,
  useProduccionWorkOrderStats,
  useWorkOrderMutations,
} from '../composables/useProduccionWorkOrders'
import {
  clampPercent,
  deviationClass,
  formatPercentSigned,
  isWorkOrderOpen,
  segmentToStatuses,
  statusQueryToSegment,
  WORK_ORDER_SEGMENTS,
  BOARD_DONE_DAYS,
  type WorkOrderSegment,
} from '../../domain/work-order-rules'
import type {
  ListWorkOrdersParams,
  ProduccionWorkOrderKind,
  ProduccionWorkOrderListItem,
  ProduccionWorkOrderPriority,
} from '../../domain/work-orders.types'
import { formatDate, WO_KIND_LABELS, WO_KIND_OPTIONS, WO_PRIORITY_LABELS, WO_PRIORITY_OPTIONS } from '../labels'
import ProduccionOtTablero from '../components/ProduccionOtTablero.vue'
import ProduccionOtFormModal from '../components/ProduccionOtFormModal.vue'
import { queryString } from '../../../../presentation/utils/route-query'
/**
 * Órdenes de trabajo: listado único con segmentos (Todas · Pendientes · En proceso · Terminadas),
 * filtros (etapa, prioridad, tipo, atrasadas) y vista Tabla / Tablero. Lee `?status=`, `?stage=`
 * (redirecciones de rutas antiguas) y `?new=1` (nueva OT de stock).
 */

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const repo = useService(produccionWorkOrdersRepositoryKey)
const m = useWorkOrderMutations()

// ── Filtros ───────────────────────────────────────────────────────────────
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const segment = ref<WorkOrderSegment>(statusQueryToSegment(route.query.status))
const stageFilter = ref(queryString(route.query.stage) || queryString(route.query.stageKey))
const priorityFilter = ref('')
const kindFilter = ref('')
const overdueFilter = ref(false)
const page = ref(1)
const limit = ref(10)

watch(
  () => route.query.status,
  (v) => (segment.value = statusQueryToSegment(v)),
)
watch(
  () => route.query.stage,
  (v) => (stageFilter.value = queryString(v)),
)
// Los filtros que vienen por query se reflejan en la URL para poder compartirla
watch([segment, stageFilter], ([seg, stage]) => {
  const { status: _s, stage: _st, stageKey: _sk, ...rest } = route.query
  void _s
  void _st
  void _sk
  const statuses = segmentToStatuses(seg)
  const next = { ...rest, ...(statuses ? { status: statuses[0] } : {}), ...(stage ? { stage } : {}) }
  if (queryString(route.query.status) === queryString(next.status) && queryString(route.query.stage) === stage) return
  void router.replace({ query: next })
})
watch([debouncedSearch, segment, stageFilter, priorityFilter, kindFilter, overdueFilter], () => {
  page.value = 1
})

const filters = computed<Omit<ListWorkOrdersParams, 'page' | 'limit'>>(() => ({
  search: debouncedSearch.value.trim() || undefined,
  status: segmentToStatuses(segment.value),
  stageKey: stageFilter.value || undefined,
  priority: (priorityFilter.value || undefined) as ProduccionWorkOrderPriority | undefined,
  kind: (kindFilter.value || undefined) as ProduccionWorkOrderKind | undefined,
  overdue: overdueFilter.value || undefined,
}))
const listParams = computed<ListWorkOrdersParams>(() => ({ ...filters.value, page: page.value, limit: limit.value }))

const activeFilterCount = computed(
  () => (stageFilter.value ? 1 : 0) + (priorityFilter.value ? 1 : 0) + (kindFilter.value ? 1 : 0) + (overdueFilter.value ? 1 : 0),
)
function clearFilters() {
  stageFilter.value = ''
  priorityFilter.value = ''
  kindFilter.value = ''
  overdueFilter.value = false
}

// Etapas configuradas (filtro y columnas del tablero)
const { data: config } = useProduccionConfigBootstrap()
const stages = computed(() =>
  [...(config.value?.productionStages ?? [])]
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => ({ stageKey: s.stageKey, label: s.label })),
)
const stageOptions = computed(() => [
  { value: '', label: 'Todas las etapas' },
  ...stages.value.map((s) => ({ value: s.stageKey, label: s.label })),
])

// ── Vista Tabla / Tablero ─────────────────────────────────────────────────
const VIEW_TABS = [
  { id: 'tabla', label: 'Tabla', icon: 'lucide:list' },
  { id: 'tablero', label: 'Tablero', icon: 'lucide:kanban' },
] as const
type ViewId = (typeof VIEW_TABS)[number]['id']
const VIEW_KEY = 'markap.produccion.ot.vista'
function readView(): ViewId {
  try {
    return localStorage.getItem(VIEW_KEY) === 'tablero' ? 'tablero' : 'tabla'
  } catch {
    return 'tabla'
  }
}
const view = ref<ViewId>(readView())
watch(view, (v) => {
  try {
    localStorage.setItem(VIEW_KEY, v)
  } catch {
    /* sin almacenamiento: la preferencia dura la sesión */
  }
})

// ── Datos ─────────────────────────────────────────────────────────────────
const { data: result, isFetching, isError, error, refetch } = useProduccionWorkOrdersList(listParams)
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)

const boardQuery = useQuery({
  queryKey: computed(() => [...produccionWorkOrdersKeys.all, 'board', filters.value] as const),
  queryFn: () => fetchAllPages((p, l) => repo.list({ ...filters.value, page: p, limit: l }), 100),
  enabled: computed(() => view.value === 'tablero'),
})
const boardRows = computed(() => (boardQuery.data.value ?? []).filter((r) => r.status !== 'CANCELLED'))
/** Terminadas del tablero: solo los últimos 30 días (la API no filtra por fecha de cierre). */
const boardDoneSince = addDaysToIsoDate(toCalendarDateString(), -BOARD_DONE_DAYS)

const { data: stats, isPending: loadingStats, isError: statsIsError, error: statsError, refetch: refetchStats } = useProduccionWorkOrderStats()

const columns = [
  { key: 'code', label: 'OT', align: 'left' as const },
  { key: 'client', label: 'Cliente', align: 'left' as const },
  { key: 'furniture', label: 'Muebles', align: 'left' as const },
  { key: 'stage', label: 'Etapa', align: 'left' as const },
  { key: 'progress', label: 'Avance', help: 'Porcentaje de etapas de la OT marcadas como terminadas.', align: 'left' as const },
  { key: 'dueAt', label: 'Compromiso', help: 'Fecha en que la OT debe estar terminada. Sale en rojo si ya pasó.', align: 'left' as const },
  { key: 'cost', label: `Estimado / real (${baseCurrency.value})`, help: 'Arriba el costo estimado; abajo el real (materiales, horas y gastos cargados) y la diferencia.', align: 'right' as const },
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

// ── Navegación y acciones ─────────────────────────────────────────────────
const goDetail = (id: string, query: Record<string, string> = {}) =>
  router.push({ name: 'produccion-ot-detalle', params: { id }, query })
const goOrder = (id: string) => router.push({ name: 'produccion-ventas-pedido-detalle', params: { id } })

const busyId = ref<string | null>(null)
async function doStart(r: Pick<ProduccionWorkOrderListItem, 'id' | 'code'>) {
  const ok = await markapAlert.confirm({
    title: `¿Iniciar ${r.code}?`,
    text: 'La OT pasa a En proceso y arranca la primera etapa.',
    confirmText: 'Iniciar',
  })
  if (!ok) return
  busyId.value = r.id
  try {
    await m.start.mutateAsync(r.id)
  } catch {
    void 0
  } finally {
    busyId.value = null
  }
}
async function doAdvance(id: string) {
  busyId.value = id
  try {
    await m.advanceStage.mutateAsync(id)
  } catch {
    void 0
  } finally {
    busyId.value = null
  }
}
async function doCancel(r: ProduccionWorkOrderListItem) {
  const ok = await markapAlert.confirmDanger({
    title: `¿Cancelar ${r.code}?`,
    text: r.orderId
      ? 'El pedido vuelve a Confirmado y podrá generar una OT nueva. Los consumos no se revierten solos.'
      : 'Los consumos de material no se revierten solos.',
    confirmText: 'Cancelar OT',
    cancelText: 'Volver',
  })
  if (!ok) return
  try {
    const res = await m.cancel.mutateAsync(r.id)
    if (res.hasConsumptions) {
      const back = await markapAlert.confirm({
        title: 'OT cancelada',
        text: 'La OT tenía consumos de material. ¿Devolver materiales al almacén ahora?',
        icon: 'warning',
        confirmText: 'Devolver materiales',
        cancelText: 'Más tarde',
      })
      if (back) void goDetail(r.id, { tab: 'materiales', accion: 'devolver' })
    } else {
      void markapAlert.toast.success('OT cancelada')
    }
  } catch {
    void 0
  }
}

const getActions = (r: ProduccionWorkOrderListItem) => [
  { label: 'Ver', icon: 'lucide:eye', onClick: () => void goDetail(r.id) },
  ...(r.orderId ? [{ label: 'Ver pedido', icon: 'lucide:shopping-bag', onClick: () => void goOrder(r.orderId!) }] : []),
  ...(r.status === 'PENDING' ? [{ label: 'Iniciar', icon: 'lucide:play', onClick: () => void doStart(r) }] : []),
  ...(r.status === 'IN_PROGRESS'
    ? [{ label: 'Cerrar', icon: 'lucide:flag', onClick: () => void goDetail(r.id, { accion: 'cerrar' }) }]
    : []),
  ...(isWorkOrderOpen(r.status)
    ? [{ label: 'Cancelar', icon: 'lucide:circle-x', separator: true, onClick: () => void doCancel(r) }]
    : []),
]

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
const onCreated = (wo: { id: string }) => void goDetail(wo.id)

const asRow = (r: unknown) => r as ProduccionWorkOrderListItem

const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  const all = await fetchAllPages((p, l) => repo.list({ ...filters.value, page: p, limit: l }))
  await exportToExcel({
    fileName: `produccion_ordenes_trabajo_${toCalendarDateString()}`,
    sheetName: 'Órdenes de trabajo',
    columns: [
      { header: 'Código', key: 'code', width: 22 },
      { header: 'Tipo', key: 'kind', width: 10 },
      { header: 'Cliente', key: 'client', width: 28 },
      { header: 'Pedido', key: 'orderCode', width: 22 },
      { header: 'Muebles', key: 'furniture', width: 34 },
      { header: 'Estado', key: 'status', width: 14 },
      { header: 'Etapa', key: 'stage', width: 16 },
      { header: 'Avance %', key: 'progress', width: 10 },
      { header: 'Prioridad', key: 'priority', width: 12 },
      { header: 'Compromiso', key: 'dueAt', width: 14 },
      { header: `Estimado (${baseCurrency.value})`, key: 'estimated', width: 16 },
      { header: `Real (${baseCurrency.value})`, key: 'actual', width: 16 },
      { header: `Desviación (${baseCurrency.value})`, key: 'deviation', width: 16 },
    ],
    rows: all.map((r) => ({
      code: r.code,
      kind: WO_KIND_LABELS[r.kind],
      client: r.kind === 'STOCK' ? 'Stock' : (r.clientName ?? ''),
      orderCode: r.orderCode ?? '',
      furniture: r.furnitureSummary,
      status: produccionStatusMeta('workOrder', r.status).label,
      stage: r.currentStageLabel ?? '',
      progress: r.progressPercent,
      priority: WO_PRIORITY_LABELS[r.priority],
      dueAt: formatDate(r.dueAt),
      estimated: r.estimatedTotal,
      actual: r.actualTotal,
      deviation: r.deviationTotal,
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Órdenes de trabajo" subtitle="Producción del taller: etapas, materiales, horas y costo real vs. estimado.">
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
            Nueva OT de stock
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div
      v-if="statsIsError"
      class="rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center gap-3 border-gray-200 dark:border-gray-800 bg-warning-50 dark:bg-warning-500/15"
    >
      <span class="max-w-xl text-error-500 dark:text-error-400">{{ getApiErrorMessage(statsError) }}</span>
      <BaseButton variant="outline" size="sm" class="ml-auto shrink-0" @click="() => refetchStats()">Reintentar</BaseButton>
    </div>
    <div v-else class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Activas" help="OT pendientes o en proceso; no cuenta terminadas ni canceladas." :value="String(stats?.active ?? 0)" :subtitle="`${stats?.inProgress ?? 0} en proceso`" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:hammer" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Atrasadas" help="OT pendientes o en proceso cuya fecha compromiso (o fin planificado) ya pasó." :value="String(stats?.overdue ?? 0)" subtitle="fecha compromiso vencida" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:calendar-x" :size="20" :class="(stats?.overdue ?? 0) > 0 ? 'text-error-500' : ''" /></template>
      </StatsCard>
      <StatsCard compact title="Terminadas del mes" :value="String(stats?.completedThisMonth ?? 0)" :subtitle="`${stats?.completed ?? 0} en total`" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Desviación promedio" help="Cuánto más (+) o menos (−) costaron de verdad las OT terminadas en 90 días frente a lo estimado, en promedio." :value="formatPercentSigned(stats?.avgDeviationPercent)" subtitle="real vs. estimado, últimos 90 días" :loading="loadingStats">
        <template #icon><AppIcon icon="lucide:scale" :size="20" :class="deviationClass(stats?.avgDeviationPercent)" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:px-6 dark:border-gray-800">
        <div class="min-w-0 flex-1">
          <SearchInput v-model="searchInput" placeholder="Buscar por código, cliente, pedido o mueble…" />
        </div>
        <BaseTabs v-model="segment" :tabs="WORK_ORDER_SEGMENTS" variant="segmented" />
        <BaseTabs v-model="view" :tabs="VIEW_TABS" variant="segmented" />
        <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.produccion.ot.filtros" @clear="clearFilters">
          <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
            <FormSelect
              :model-value="stageFilter"
              label="Etapa"
              help="Muestra las OT en proceso que están en esa etapa del taller."
              :options="stageOptions"
              @update:model-value="stageFilter = ($event as string | null) ?? ''"
            />
            <FormSelect
              :model-value="priorityFilter"
              label="Prioridad"
              :options="WO_PRIORITY_OPTIONS"
              @update:model-value="priorityFilter = ($event as string | null) ?? ''"
            />
            <FormSelect
              :model-value="kindFilter"
              label="Tipo"
              help="De pedido: se creó desde un pedido de venta de un cliente. De stock: se fabrica para tener en almacén."
              :options="WO_KIND_OPTIONS"
              @update:model-value="kindFilter = ($event as string | null) ?? ''"
            />
            <FormCheckbox
              v-model="overdueFilter"
              label="Solo atrasadas"
              help="OT pendientes o en proceso cuya fecha compromiso (o, si no tiene, el fin programado) ya pasó."
            />
          </div>
        </CollapsibleFilters>
      </div>

      <div v-if="view === 'tabla' && isError" class="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500 dark:text-error-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>

      <div v-else-if="view === 'tablero'" class="p-4 sm:p-5">
        <div v-if="boardQuery.isError.value" class="flex flex-col items-center gap-3 py-12 text-center">
          <p class="text-sm text-error-500">{{ getApiErrorMessage(boardQuery.error.value) }}</p>
          <BaseButton variant="outline" size="sm" @click="() => boardQuery.refetch()">Reintentar</BaseButton>
        </div>
        <ProduccionOtTablero
          v-else
          :rows="boardRows"
          :stages="stages"
          :done-since="boardDoneSince"
          :loading="boardQuery.isFetching.value"
          :can-write="canWrite"
          :busy-id="busyId"
          @open="(id) => goDetail(id)"
          @start="(id) => doStart({ id, code: boardRows.find((r) => r.id === id)?.code ?? 'la OT' })"
          @advance="doAdvance"
        />
      </div>

      <template v-else>
        <DataTable :columns="columns" :data="rows" :loading="isFetching" empty-text="No hay órdenes de trabajo con estos filtros." row-key="id">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex flex-col items-start gap-1 text-left" @click="goDetail(asRow(row).id)">
                <span class="font-medium text-gray-800 hover:text-brand-500 dark:text-white/90 dark:hover:text-brand-400">{{ asRow(row).code }}</span>
                <span class="flex flex-wrap items-center gap-1.5">
                  <ProduccionStatusBadge kind="workOrder" :status="asRow(row).status" />
                  <Badge :variant="asRow(row).kind === 'STOCK' ? 'warning' : 'neutral'">{{ WO_KIND_LABELS[asRow(row).kind] }}</Badge>
                </span>
              </button>
            </td>
            <td class="px-4 py-3 text-sm">
              <template v-if="asRow(row).kind === 'STOCK'">
                <span class="text-gray-500 dark:text-gray-400">Stock</span>
              </template>
              <template v-else>
                <span class="block text-gray-800 dark:text-white/90">{{ asRow(row).clientName ?? '—' }}</span>
                <button
                  v-if="asRow(row).orderId"
                  type="button"
                  class="text-xs text-gray-500 hover:text-brand-500"
                  @click="goOrder(asRow(row).orderId!)"
                >
                  {{ asRow(row).orderCode }}
                </button>
              </template>
            </td>
            <td class="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
              <span class="block max-w-56 truncate">{{ asRow(row).furnitureSummary }}</span>
            </td>
            <td class="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">
              {{ asRow(row).status === 'IN_PROGRESS' ? (asRow(row).currentStageLabel ?? '—') : '—' }}
            </td>
            <td class="px-4 py-3 text-sm">
              <div class="flex w-28 flex-col gap-1">
                <span class="text-xs tabular-nums text-gray-600 dark:text-gray-400">{{ clampPercent(asRow(row).progressPercent).toFixed(0) }} %</span>
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                  <div class="h-full rounded-full bg-brand-500" :style="{ width: `${clampPercent(asRow(row).progressPercent)}%` }" />
                </div>
              </div>
            </td>
            <td class="px-4 py-3 text-sm">
              <span :class="asRow(row).isOverdue ? 'font-medium text-error-600 dark:text-error-500' : 'text-gray-600 dark:text-gray-400'">
                {{ formatDate(asRow(row).dueAt) }}
              </span>
              <span v-if="asRow(row).isOverdue" class="block text-xs text-error-500">Atrasada</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              <span class="block text-gray-500 dark:text-gray-400">{{ format(asRow(row).estimatedTotal) }}</span>
              <span class="block font-medium text-gray-800 dark:text-white/90">{{ format(asRow(row).actualTotal) }}</span>
              <span v-if="asRow(row).actualTotal > 0" class="block text-xs" :class="deviationClass(asRow(row).deviationTotal)">
                {{ asRow(row).deviationTotal > 0 ? '+' : '' }}{{ format(asRow(row).deviationTotal) }}
              </span>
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

    <ProduccionOtFormModal v-model:open="showNew" @created="onCreated" />
  </div>
</template>
