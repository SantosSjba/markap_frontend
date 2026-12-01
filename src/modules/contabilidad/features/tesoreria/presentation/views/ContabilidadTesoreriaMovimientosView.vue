<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatDocDate, periodLabel } from '../../../../domain/document-rules'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import {
  TREASURY_MOVEMENT_FILTER_OPTIONS,
  TREASURY_MOVEMENT_TYPE_LABELS,
  TREASURY_ORIGIN_FILTER_OPTIONS,
  TREASURY_ORIGIN_TYPE_LABELS,
  TREASURY_STATUS_FILTER_OPTIONS,
} from '../../domain/treasury.types'
import { accountAmount, isInflow, movementAccountLabel, movementTotals } from '../../domain/treasury-rules'
import {
  useContabilidadBankAccounts,
  useContabilidadCashBoxes,
  useContabilidadTreasuryMovements,
} from '../composables/useContabilidadTreasury'
import ContabilidadMovimientosTable from '../components/ContabilidadMovimientosTable.vue'
import ContabilidadMovimientoFormModal from '../components/ContabilidadMovimientoFormModal.vue'
/** Movimientos de caja y bancos del periodo, con origen, estado, filtros y anulación. */

const route = useRoute()
const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))
const q = (v: unknown) => (typeof v === 'string' ? v : '')

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const statusFilter = ref('')
const originFilter = ref('')
const typeFilter = ref('')
/** «BANK:id» / «CASH:id» o vacío. */
const accountFilter = ref(
  q(route.query.bankAccountId) ? `BANK:${q(route.query.bankAccountId)}` : q(route.query.cashBoxId) ? `CASH:${q(route.query.cashBoxId)}` : '',
)
watch(accountFilter, (v) => {
  const { bankAccountId: _b, cashBoxId: _c, ...rest } = route.query
  void _b
  void _c
  const [type, id] = v.split(':')
  void router.replace({ query: id ? { ...rest, [type === 'BANK' ? 'bankAccountId' : 'cashBoxId']: id } : rest })
})

const { data: cashData } = useContabilidadCashBoxes()
const { data: bankData } = useContabilidadBankAccounts()
const accountOptions = computed(() => [
  { value: '', label: 'Todas las cajas y bancos' },
  ...(cashData.value?.cashBoxes ?? []).map((c) => ({ value: `CASH:${c.id}`, label: `Caja · ${c.name}` })),
  ...(bankData.value?.bankAccounts ?? []).map((b) => ({ value: `BANK:${b.id}`, label: `${b.bankName} · ${b.accountNumber} · ${b.currency}` })),
])

const params = computed(() => {
  const [type, id] = accountFilter.value.split(':')
  return {
    periodId: activePeriod.value?.id,
    status: statusFilter.value || undefined,
    originType: originFilter.value || undefined,
    movementType: typeFilter.value || undefined,
    bankAccountId: type === 'BANK' ? id : undefined,
    cashBoxId: type === 'CASH' ? id : undefined,
    search: search.value.trim() || undefined,
  }
})
const { data, isFetching, isError, error, refetch } = useContabilidadTreasuryMovements(params)
const rows = computed(() => data.value?.movements ?? [])
const originLabels = computed(() => data.value?.originTypeLabels ?? {})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(rows, () => [JSON.stringify(params.value)])
const totals = computed(() => movementTotals(rows.value, { excludeTransfers: true }))
const cancelledCount = computed(() => rows.value.filter((m) => m.status === 'CANCELLED').length)

const activeFilterCount = computed(
  () => [statusFilter.value, originFilter.value, typeFilter.value, accountFilter.value].filter(Boolean).length,
)
function clearFilters() {
  statusFilter.value = ''
  originFilter.value = ''
  typeFilter.value = ''
  accountFilter.value = ''
}

const movementOpen = ref(false)
const movementType = ref<'IN' | 'OUT'>('IN')
function openMovement(t: 'IN' | 'OUT') {
  movementType.value = t
  movementOpen.value = true
}

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  const labels = { ...TREASURY_ORIGIN_TYPE_LABELS, ...originLabels.value }
  void exportToExcel({
    fileName: 'contabilidad_movimientos_tesoreria',
    sheetName: 'Movimientos',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Tipo', key: 'type', width: 20 },
      { header: 'Origen', key: 'origin', width: 22 },
      { header: 'Caja / banco', key: 'account', width: 28 },
      { header: 'Glosa', key: 'desc', width: 36 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'Importe (moneda cuenta)', key: 'accountAmount', width: 16 },
      { header: 'TC', key: 'rate', width: 8 },
      { header: 'Importe (S/)', key: 'amount', width: 14 },
      { header: 'Estado', key: 'status', width: 12 },
      { header: 'Motivo anulación', key: 'reason', width: 30 },
    ],
    rows: rows.value.map((m) => ({
      date: formatDocDate(m.movementDate),
      type: TREASURY_MOVEMENT_TYPE_LABELS[m.movementType] ?? m.movementType,
      origin: labels[m.originType ?? 'MANUAL'] ?? m.originType ?? '',
      account: movementAccountLabel(m),
      desc: m.description,
      currency: m.currencyCode,
      accountAmount: (isInflow(m.movementType) ? 1 : -1) * accountAmount(m),
      rate: m.exchangeRate ? Number(m.exchangeRate) : null,
      amount: (isInflow(m.movementType) ? 1 : -1) * Number(m.amount),
      status: m.status === 'CANCELLED' ? 'Anulado' : m.reconciledAt ? 'Conciliado' : 'Vigente',
      reason: m.cancelReason ?? '',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Movimientos de tesorería"
      :subtitle="`Ingresos y egresos de cajas y bancos en ${periodName}.`"
      help="Incluye los movimientos manuales y los generados por cobros, pagos, transferencias y tributos. Los anulados quedan en la lista con su motivo y no suman a los saldos."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!rows.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <template v-if="canWrite">
            <BaseButton variant="outline" icon="lucide:arrow-up-right" class="flex-1 justify-center sm:flex-none" @click="openMovement('OUT')">Egreso</BaseButton>
            <BaseButton variant="primary" icon="lucide:arrow-down-left" class="flex-1 justify-center sm:flex-none" @click="openMovement('IN')">Ingreso</BaseButton>
          </template>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Ingresos" help="Ingresos vigentes del periodo (con los filtros aplicados), en soles. No incluye las transferencias entre cajas y bancos propios." :value="formatMoney(totals.inflow, 'PEN')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Egresos" help="Egresos vigentes del periodo (con los filtros aplicados), en soles. No incluye las transferencias entre cajas y bancos propios." :value="formatMoney(totals.outflow, 'PEN')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Neto" help="Ingresos menos egresos, sin transferencias internas. Debajo, el importe transferido entre cajas y bancos propios (no cambia el efectivo total)." :value="formatMoney(totals.net, 'PEN')" :subtitle="totals.transfersOut || totals.transfersIn ? `Transf. ${formatMoney(Math.max(totals.transfersOut, totals.transfersIn), 'PEN')}` : undefined" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:scale" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Anulados" help="Movimientos anulados: su asiento se revirtió y no cuentan en los saldos." :value="String(cancelledCount)" :subtitle="`${rows.length} ${rows.length === 1 ? 'movimiento' : 'movimientos'}`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:circle-x" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <ContabilidadMovimientosTable
          :rows="pageRows"
          :loading="isFetching && !data"
          :origin-labels="originLabels"
          :empty-text="activePeriod ? 'No hay movimientos con estos filtros.' : 'Seleccione un periodo en la barra de contexto.'"
        >
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por glosa…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.tesoreria-movimientos.filtros" @clear="clearFilters">
              <div class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <FormSelect :model-value="accountFilter" label="Caja o banco" :options="accountOptions" @update:model-value="accountFilter = ($event as string | null) ?? ''" />
                <FormSelect :model-value="typeFilter" label="Tipo" :options="TREASURY_MOVEMENT_FILTER_OPTIONS" @update:model-value="typeFilter = ($event as string | null) ?? ''" />
                <FormSelect
                  :model-value="originFilter"
                  label="Origen"
                  help="Documento que generó el movimiento."
                  :options="TREASURY_ORIGIN_FILTER_OPTIONS"
                  @update:model-value="originFilter = ($event as string | null) ?? ''"
                />
                <FormSelect :model-value="statusFilter" label="Estado" :options="TREASURY_STATUS_FILTER_OPTIONS" @update:model-value="statusFilter = ($event as string | null) ?? ''" />
              </div>
            </CollapsibleFilters>
          </template>
        </ContabilidadMovimientosTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadMovimientoFormModal
      v-model:open="movementOpen"
      :movement-type="movementType"
      :source-type="accountFilter.startsWith('BANK') ? 'BANK' : 'CASH'"
      :account-id="accountFilter.split(':')[1] ?? null"
    />
  </div>
</template>
