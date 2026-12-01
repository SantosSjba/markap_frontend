<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatDocDate, periodLabel } from '../../../../domain/document-rules'
import type { CancelDocumentBody } from '../../../../domain/document.types'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import { TREASURY_STATUS_FILTER_OPTIONS } from '../../domain/treasury.types'
import { toTransferRow, type TransferPair } from '../../domain/treasury-rules'
import { useContabilidadCancelTreasuryTransfer, useContabilidadTreasuryTransfers } from '../composables/useContabilidadTreasury'
import ContabilidadTransferenciaFormModal from '../components/ContabilidadTransferenciaFormModal.vue'
/** Transferencias entre cajas y bancos del periodo (ambos lados), con alta en modal y anulación. */

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

// Transferencias agrupadas en el servidor (ambas patas); el estado se filtra allí.
const statusFilter = ref('')
const params = computed(() => ({ periodId: activePeriod.value?.id, status: statusFilter.value || undefined }))
const { data, isFetching, isError, error, refetch } = useContabilidadTreasuryTransfers(params)
const pairs = computed(() => (data.value?.transfers ?? []).map(toTransferRow))

const searchInput = ref('')
const filtered = computed(() => {
  const term = searchInput.value.trim().toLowerCase()
  return pairs.value.filter((p) => !term || `${p.description} ${p.fromLabel} ${p.toLabel}`.toLowerCase().includes(term))
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [searchInput.value, statusFilter.value])

const totals = computed(() => data.value?.totals)
const liveCount = computed(() => totals.value?.count ?? 0)
const cancelledCount = computed(() => totals.value?.cancelled ?? 0)
const movedPen = computed(() => Number(totals.value?.movedPen ?? 0))
const fxTotal = computed(() => Number(totals.value?.fxDifference ?? 0))

const columns = [
  { key: 'date', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as TransferPair).date, card: 'field' as const },
  { key: 'route', label: 'Origen → destino', card: 'title' as const },
  { key: 'fromAmount', label: 'Sale', align: 'right' as const, help: 'Importe en la moneda de la cuenta de origen; debajo, en soles.' },
  { key: 'toAmount', label: 'Llega', align: 'right' as const, help: 'Importe en la moneda de la cuenta de destino; debajo, en soles.' },
  { key: 'fx', label: 'Dif. cambio', align: 'right' as const, help: 'Entre monedas distintas: lo que llega menos lo que sale, en soles. Ganancia → 776; pérdida → 676.' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const },
]

const newOpen = ref(false)
const cancelTarget = ref<TransferPair | null>(null)
const cancelOpen = ref(false)
const cancelTransfer = useContabilidadCancelTreasuryTransfer()
async function onCancel(body: CancelDocumentBody) {
  if (!cancelTarget.value) return
  try {
    await cancelTransfer.mutateAsync({ transferGroupId: cancelTarget.value.groupId, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}
function actions(p: TransferPair): ActionItem[] {
  const items: ActionItem[] = []
  if (p.journalEntryId) {
    items.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => void router.push({ name: 'contabilidad-asiento-detalle', params: { id: p.journalEntryId! } }) })
  }
  if (canWrite.value && p.status !== 'CANCELLED') {
    items.push({
      label: 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      separator: items.length > 0,
      onClick: () => {
        cancelTarget.value = p
        cancelOpen.value = true
      },
    })
  }
  return items
}
const asRow = (r: unknown) => r as TransferPair

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: 'contabilidad_transferencias',
    sheetName: 'Transferencias',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Glosa', key: 'desc', width: 34 },
      { header: 'Origen', key: 'from', width: 26 },
      { header: 'Moneda origen', key: 'fromCur', width: 10 },
      { header: 'Sale', key: 'fromAmount', width: 14 },
      { header: 'Destino', key: 'to', width: 26 },
      { header: 'Moneda destino', key: 'toCur', width: 10 },
      { header: 'Llega', key: 'toAmount', width: 14 },
      { header: 'Dif. cambio (S/)', key: 'fx', width: 14 },
      { header: 'Estado', key: 'status', width: 10 },
    ],
    rows: filtered.value.map((p) => ({
      date: formatDocDate(p.date),
      desc: p.description,
      from: p.fromLabel,
      fromCur: p.fromCurrency,
      fromAmount: p.fromAmount,
      to: p.toLabel,
      toCur: p.toCurrency,
      toAmount: p.toAmount,
      fx: p.fxDifference,
      status: p.status === 'CANCELLED' ? 'Anulada' : 'Vigente',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Transferencias"
      :subtitle="`Movimientos de dinero entre cajas y bancos propios en ${periodName}.`"
      help="Una transferencia genera dos movimientos (salida e ingreso) y un asiento. Entre monedas distintas se registran ambos importes y la diferencia de cambio."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" @click="newOpen = true">Nueva transferencia</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <StatsCard compact title="Transferencias" :value="String(liveCount)" :subtitle="`${cancelledCount} ${cancelledCount === 1 ? 'anulada' : 'anuladas'}`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:arrow-left-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Importe movido" help="Suma de lo que salió de las cuentas de origen, en soles (transferencias vigentes)." :value="formatMoney(movedPen, 'PEN')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Diferencia de cambio" help="Ganancias (+) y pérdidas (−) por cambio de moneda en las transferencias del periodo." :value="formatMoney(fxTotal, 'PEN')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="isFetching && !data" empty-text="No hay transferencias en el periodo." row-key="groupId">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por glosa, caja o banco…" />
            </div>
            <CollapsibleFilters :active-count="statusFilter ? 1 : 0" storage-key="markap.contabilidad.transferencias.filtros" @clear="statusFilter = ''">
              <FormSelect :model-value="statusFilter" label="Estado" :options="TREASURY_STATUS_FILTER_OPTIONS" @update:model-value="statusFilter = ($event as string | null) ?? ''" />
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).date) }}</td>
            <td class="px-4 py-3 text-sm">
              <!-- Un solo bloque: en la tarjeta móvil origen → destino y glosa van uno debajo del otro -->
              <div class="min-w-0">
                <div class="text-gray-800 dark:text-white/90">{{ asRow(row).fromLabel }} → {{ asRow(row).toLabel }}</div>
                <div class="text-xs font-normal text-gray-500">{{ asRow(row).description }}</div>
              </div>
              <div v-if="asRow(row).status === 'CANCELLED' && asRow(row).cancelReason" class="text-xs text-error-500">Anulada: {{ asRow(row).cancelReason }}</div>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              {{ formatMoney(asRow(row).fromAmount, asRow(row).fromCurrency) }}
              <span v-if="asRow(row).fromCurrency !== 'PEN'" class="block text-xs text-gray-500">{{ formatMoney(asRow(row).fromPen, 'PEN') }}</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              {{ formatMoney(asRow(row).toAmount, asRow(row).toCurrency) }}
              <span v-if="asRow(row).toCurrency !== 'PEN'" class="block text-xs text-gray-500">{{ formatMoney(asRow(row).toPen, 'PEN') }}</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              <span :class="asRow(row).fxDifference > 0 ? 'text-success-600' : asRow(row).fxDifference < 0 ? 'text-error-600' : 'text-gray-400'">
                {{ asRow(row).fxDifference ? formatMoney(asRow(row).fxDifference, 'PEN') : '—' }}
              </span>
            </td>
            <td class="px-4 py-3">
              <Badge :variant="asRow(row).status === 'CANCELLED' ? 'error' : 'info'">{{ asRow(row).status === 'CANCELLED' ? 'Anulada' : 'Vigente' }}</Badge>
            </td>
            <td class="px-4 py-3 text-right"><ActionsDropdown v-if="actions(asRow(row)).length" :items="actions(asRow(row))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadTransferenciaFormModal v-model:open="newOpen" />
    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      title="Anular transferencia"
      :document-label="cancelTarget ? `${formatDocDate(cancelTarget.date)} · ${cancelTarget.fromLabel} → ${cancelTarget.toLabel}` : ''"
      consequence="Se anulan los dos movimientos (salida e ingreso) y se revierte el asiento de la transferencia."
      :loading="cancelTransfer.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
