<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatDocDate, periodLabel, sumBy } from '../../../../domain/document-rules'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import { TREASURY_MOVEMENT_TYPE_LABELS, type ContabilidadCashBoxDTO } from '../../domain/treasury.types'
import { hasLedgerDifference, isInflow, movementTotals, treasuryLedgerSummary } from '../../domain/treasury-rules'
import ContabilidadTreasuryLedgerNotice from '../components/ContabilidadTreasuryLedgerNotice.vue'
import {
  useContabilidadCashBoxes,
  useContabilidadTreasuryMovements,
  useContabilidadUpdateCashBox,
} from '../composables/useContabilidadTreasury'
import ContabilidadMovimientosTable from '../components/ContabilidadMovimientosTable.vue'
import ContabilidadMovimientoFormModal from '../components/ContabilidadMovimientoFormModal.vue'
import ContabilidadCajaFormModal from '../components/ContabilidadCajaFormModal.vue'
import ContabilidadTransferenciaFormModal from '../components/ContabilidadTransferenciaFormModal.vue'
/** Cajas (efectivo en soles): saldos, alta/edición y movimientos de la caja seleccionada. */

const route = useRoute()
const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodName = computed(() => (activePeriod.value ? periodLabel(activePeriod.value.year, activePeriod.value.month) : 'sin periodo'))

const { data: cashData, isFetching: loadingBoxes } = useContabilidadCashBoxes()
const boxes = computed(() => cashData.value?.cashBoxes ?? [])
const activeBoxes = computed(() => boxes.value.filter((b) => b.isActive))
const totalCash = computed(() => sumBy(activeBoxes.value, (b) => Number(b.balance)))
const ledger = computed(() =>
  treasuryLedgerSummary(boxes.value.map((b) => ({ accountId: b.accountId, isActive: b.isActive, balancePen: Number(b.balance), ledgerBalance: b.ledgerBalance }))),
)
const ledgerAccounts = computed(() => [...new Set(activeBoxes.value.map((b) => b.accountCode))].join(', '))

const selectedId = ref(typeof route.query.cashBoxId === 'string' ? route.query.cashBoxId : '')
watch(
  boxes,
  (list) => {
    if (!list.some((b) => b.id === selectedId.value)) selectedId.value = (list.find((b) => b.isActive) ?? list[0])?.id ?? ''
  },
  { immediate: true },
)
const selected = computed(() => boxes.value.find((b) => b.id === selectedId.value) ?? null)

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const params = computed(() => ({
  periodId: activePeriod.value?.id,
  sourceType: 'CASH',
  cashBoxId: selectedId.value || undefined,
  search: search.value.trim() || undefined,
}))
const { data: movData, isFetching: loadingMovements } = useContabilidadTreasuryMovements(params)
const movements = computed(() => (selectedId.value ? (movData.value?.movements ?? []) : []))
const totals = computed(() => movementTotals(movements.value, { excludeTransfers: true }))
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(movements, () => [selectedId.value, search.value])

const movementOpen = ref(false)
const movementType = ref<'IN' | 'OUT'>('IN')
function openMovement(t: 'IN' | 'OUT') {
  movementType.value = t
  movementOpen.value = true
}
const boxFormOpen = ref(false)
const editingBox = ref<ContabilidadCashBoxDTO | null>(null)
const transferOpen = ref(false)
const updateBox = useContabilidadUpdateCashBox()

function boxActions(b: ContabilidadCashBoxDTO): ActionItem[] {
  if (!canWrite.value) return []
  return [
    {
      label: 'Editar',
      icon: 'lucide:pencil',
      onClick: () => {
        editingBox.value = b
        boxFormOpen.value = true
      },
    },
    {
      label: b.isActive ? 'Desactivar' : 'Activar',
      icon: b.isActive ? 'lucide:power-off' : 'lucide:power',
      onClick: () => void updateBox.mutateAsync({ id: b.id, body: { isActive: !b.isActive } }).catch(() => undefined),
    },
  ]
}
function newBox() {
  editingBox.value = null
  boxFormOpen.value = true
}

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `contabilidad_caja_${selected.value?.code ?? ''}`,
    sheetName: 'Caja',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Tipo', key: 'type', width: 20 },
      { header: 'Glosa', key: 'desc', width: 40 },
      { header: 'Importe (S/)', key: 'amount', width: 14 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: movements.value.map((m) => ({
      date: formatDocDate(m.movementDate),
      type: TREASURY_MOVEMENT_TYPE_LABELS[m.movementType] ?? m.movementType,
      desc: m.description,
      amount: (isInflow(m.movementType) ? 1 : -1) * Number(m.amount),
      status: m.status === 'CANCELLED' ? 'Anulado' : 'Vigente',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Caja"
      :subtitle="`Efectivo de la empresa y sus movimientos en ${periodName}.`"
      help="Las cajas manejan efectivo en soles. Los cobros y pagos en efectivo generan sus movimientos automáticamente; aquí se registran los ingresos y egresos manuales (gastos menores, reposiciones, aportes)."
    >
      <template #actions>
        <div v-if="canWrite" class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" @click="newBox">Nueva caja</BaseButton>
          <BaseButton variant="outline" icon="lucide:arrow-left-right" class="flex-1 justify-center sm:flex-none" @click="transferOpen = true">Transferir</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Efectivo total" help="Suma de los saldos de las cajas activas según sus movimientos de tesorería vigentes." :value="formatMoney(totalCash, 'PEN')" :subtitle="`${activeBoxes.length} ${activeBoxes.length === 1 ? 'caja activa' : 'cajas activas'}`" :loading="loadingBoxes && !cashData">
        <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Saldo contable"
        :help="`Saldo en el libro mayor de ${ledgerAccounts ? `la cuenta ${ledgerAccounts}` : 'las cuentas de caja'} (el mismo del inicio y del balance). Si difiere del efectivo total, hay movimientos registrados por asientos manuales.`"
        :value="ledger.hasLedger ? formatMoney(ledger.ledger, 'PEN') : '—'"
        :subtitle="ledger.hasLedger && hasLedgerDifference(ledger.difference) ? `Dif. ${formatMoney(ledger.difference, 'PEN')}` : undefined"
        :loading="loadingBoxes && !cashData"
      >
        <template #icon><AppIcon icon="lucide:book-open" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Ingresos" :help="`Ingresos vigentes de ${selected?.name ?? 'la caja seleccionada'} en ${periodName}. Las transferencias entre cajas y bancos no se cuentan.`" :value="formatMoney(totals.inflow, 'PEN')" :loading="loadingMovements && !movData">
        <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Egresos" :help="`Egresos vigentes de ${selected?.name ?? 'la caja seleccionada'} en ${periodName}. Las transferencias entre cajas y bancos no se cuentan.`" :value="formatMoney(totals.outflow, 'PEN')" :loading="loadingMovements && !movData">
        <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
      </StatsCard>
    </div>

    <ContabilidadTreasuryLedgerNotice v-if="ledger.hasLedger" :treasury="ledger.treasury" :ledger="ledger.ledger" :difference="ledger.difference" treasury-label="el efectivo total" />

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div
        v-for="b in boxes"
        :key="b.id"
        role="button"
        tabindex="0"
        class="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border bg-white p-4 text-left transition dark:bg-white/3"
        :class="b.id === selectedId ? 'border-brand-500 ring-1 ring-brand-500' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'"
        @click="selectedId = b.id"
        @keydown.enter="selectedId = b.id"
      >
        <div class="min-w-0">
          <div class="font-medium text-gray-800 dark:text-white/90">{{ b.name }}</div>
          <div class="text-xs text-gray-500">{{ b.code }}</div>
          <Badge v-if="!b.isActive" variant="neutral" class="mt-1">Inactiva</Badge>
        </div>
        <div class="flex items-start gap-1">
          <div class="text-right">
            <span class="block text-base font-semibold whitespace-nowrap tabular-nums" :class="Number(b.balance) < 0 ? 'text-error-600' : ''">{{ formatMoney(b.balance, 'PEN') }}</span>
            <span
              v-if="b.ledgerBalance != null && hasLedgerDifference(b.ledgerDifference)"
              class="block text-xs whitespace-nowrap text-warning-600 tabular-nums dark:text-warning-400"
              :title="b.ledgerAccountShared ? `Saldo de toda la cuenta ${b.accountCode} (la comparten varias cajas)` : `Saldo contable de la cuenta ${b.accountCode}`"
            >
              Contable {{ formatMoney(b.ledgerBalance, 'PEN') }}{{ b.ledgerAccountShared ? '*' : '' }}
            </span>
          </div>
          <ActionsDropdown v-if="boxActions(b).length" :items="boxActions(b)" />
        </div>
      </div>
      <p v-if="!boxes.length && !loadingBoxes" class="text-sm text-gray-500">No hay cajas registradas.</p>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
        <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Movimientos de {{ selected?.name ?? 'la caja' }}</h3>
        <div class="flex flex-wrap gap-2">
          <BaseButton variant="outline" size="sm" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!movements.length" @click="handleExport">
            <ExcelIcon class="h-4 w-4" />
            Exportar
          </BaseButton>
          <template v-if="canWrite && selected?.isActive">
            <BaseButton variant="outline" size="sm" icon="lucide:arrow-up-right" class="flex-1 justify-center sm:flex-none" @click="openMovement('OUT')">Egreso</BaseButton>
            <BaseButton variant="primary" size="sm" icon="lucide:arrow-down-left" class="flex-1 justify-center sm:flex-none" @click="openMovement('IN')">Ingreso</BaseButton>
          </template>
        </div>
      </div>
      <ContabilidadMovimientosTable
        :rows="pageRows"
        :loading="loadingMovements && !movData"
        :origin-labels="movData?.originTypeLabels ?? {}"
        :show-account="false"
        :empty-text="selected ? 'Sin movimientos en el periodo.' : 'Seleccione una caja.'"
      >
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="searchInput" placeholder="Buscar por glosa…" />
          </div>
        </template>
      </ContabilidadMovimientosTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
      </div>
    </BaseCard>

    <ContabilidadMovimientoFormModal v-model:open="movementOpen" :movement-type="movementType" source-type="CASH" :account-id="selectedId || null" />
    <ContabilidadCajaFormModal v-model:open="boxFormOpen" :initial="editingBox" />
    <ContabilidadTransferenciaFormModal v-model:open="transferOpen" />
  </div>
</template>
