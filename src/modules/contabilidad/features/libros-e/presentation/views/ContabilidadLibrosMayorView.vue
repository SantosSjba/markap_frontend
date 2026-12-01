<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatPeriodName, roundPen, toAmount } from '../../../tributos/domain/taxes.rules'
import { fmtDate, fmtPen } from '../../../tributos/presentation/format'
import { useClientPagination } from '../../../tributos/presentation/composables/useClientPagination'
import { balanceNature, ledgerAccountSummary } from '../../domain/ple.rules'
import type { ContabilidadLibroMayorAccountDTO, ContabilidadLibroMayorLineDTO } from '../../domain/ple.types'
import { useContabilidadLibroMayor } from '../composables/useContabilidadPle'

const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
// Se piden todas las cuentas del periodo y se filtra en el navegador.
const { data, isLoading } = useContabilidadLibroMayor(periodId, computed(() => undefined))
const accounts = computed(() => data.value?.accounts ?? [])
const accountFilter = ref('')
const accountOptions = computed(() => [
  { value: '', label: 'Todas las cuentas' },
  ...accounts.value.map((a) => ({ value: a.accountId, label: `${a.accountCode} — ${a.accountName}` })),
])
const visible = computed(() =>
  accountFilter.value ? accounts.value.filter((a) => a.accountId === accountFilter.value) : accounts.value,
)
const { pageRows, pagination, setPage, setPageSize } = useClientPagination(visible, 10)

const totals = computed(() => {
  const debit = roundPen(accounts.value.reduce((s, a) => s + toAmount(a.totalDebit), 0))
  const credit = roundPen(accounts.value.reduce((s, a) => s + toAmount(a.totalCredit), 0))
  return { debit, credit, balanced: Math.abs(debit - credit) < 0.01 }
})
const withMovement = computed(() => accounts.value.filter((a) => a.lines.length > 0).length)
const summaryOf = (a: ContabilidadLibroMayorAccountDTO) => ledgerAccountSummary(a)

const expanded = ref<Set<string>>(new Set())
function toggle(id: string) {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}
function signed(balance: string | number) {
  const b = balanceNature(balance)
  return b.nature === 'Saldado' ? fmtPen(0) : `${fmtPen(b.amount)} ${b.nature === 'Deudor' ? 'D' : 'A'}`
}

const lineColumns: DataTableColumn[] = [
  { key: 'date', label: 'Fecha' },
  { key: 'entry', label: 'Asiento', help: 'Número del asiento en el libro diario.' },
  { key: 'description', label: 'Glosa' },
  { key: 'debit', label: 'Debe', align: 'right' },
  { key: 'credit', label: 'Haber', align: 'right' },
  {
    key: 'balance',
    label: 'Saldo',
    align: 'right',
    help: 'Saldo acumulado después de cada movimiento. «D» deudor (debe mayor que haber), «A» acreedor.',
  },
]

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  const rows = visible.value.flatMap((a) => {
    const s = summaryOf(a)
    return [
      { account: a.accountCode, accountName: a.accountName, date: '', entry: '', description: 'Saldo anterior', debit: '', credit: '', balance: s.opening },
      ...a.lines.map((l) => ({
        account: a.accountCode,
        accountName: a.accountName,
        date: fmtDate(l.entryDate),
        entry: l.entryNumber,
        description: l.description,
        debit: toAmount(l.debit),
        credit: toAmount(l.credit),
        balance: toAmount(l.runningBalance),
      })),
      { account: a.accountCode, accountName: a.accountName, date: '', entry: '', description: 'Saldo final', debit: toAmount(a.totalDebit), credit: toAmount(a.totalCredit), balance: s.closing },
    ]
  })
  void exportToExcel({
    fileName: `libro_mayor_${activePeriod.value?.year}${String(activePeriod.value?.month ?? '').padStart(2, '0')}`,
    sheetName: 'Libro mayor',
    columns: [
      { header: 'Cuenta', key: 'account', width: 10 },
      { header: 'Denominación', key: 'accountName', width: 32 },
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Asiento', key: 'entry', width: 10 },
      { header: 'Glosa', key: 'description', width: 40 },
      { header: 'Debe', key: 'debit', width: 14 },
      { header: 'Haber', key: 'credit', width: 14 },
      { header: 'Saldo (+ deudor / − acreedor)', key: 'balance', width: 18 },
    ],
    rows,
  })
}

const pageHelp = [
  { term: 'Libro mayor', text: 'Movimientos de cada cuenta del plan contable con su saldo acumulado. En el PLE corresponde al formato 6.1.' },
  { term: 'Saldo', text: 'Deudor (D) cuando el debe supera al haber; acreedor (A) en el caso contrario.' },
  { term: 'Saldo anterior', text: 'Saldo de la cuenta al cierre del periodo anterior (todos los asientos vigentes desde el inicio). Saldo anterior + debe − haber del periodo = saldo final, que coincide con el estado de situación financiera.' },
]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader title="Libro mayor" :subtitle="`Movimientos por cuenta · ${periodName}`" :help-items="pageHelp">
      <template #actions>
        <BaseButton variant="outline" class="flex w-full items-center justify-center gap-2 sm:w-auto" :loading="isExporting" :disabled="!visible.length" @click="handleExport">
          <ExcelIcon class="h-5 w-5" />
          Exportar
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Cuentas con movimiento" :value="withMovement.toLocaleString('es-PE')" :subtitle="accounts.length > withMovement ? `${(accounts.length - withMovement).toLocaleString('es-PE')} solo con saldo anterior` : undefined" :loading="isLoading" help="Cuentas con al menos un asiento en el periodo. También se listan las cuentas que solo traen saldo anterior.">
        <template #icon><AppIcon icon="lucide:list-tree" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Total debe" :value="fmtPen(totals.debit)" :loading="isLoading" help="Suma del debe del periodo de todas las cuentas.">
        <template #icon><AppIcon icon="lucide:arrow-left" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Total haber" :value="fmtPen(totals.credit)" :loading="isLoading" help="Suma del haber del periodo de todas las cuentas.">
        <template #icon><AppIcon icon="lucide:arrow-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Cuadre" :value="totals.balanced ? 'Cuadra' : 'Descuadrado'" :loading="isLoading" help="Debe y haber totales deben ser iguales (partida doble).">
        <template #icon><AppIcon :icon="totals.balanced ? 'lucide:circle-check' : 'lucide:triangle-alert'" :size="20" /></template>
      </StatsCard>
    </div>

    <div class="w-full max-w-xl min-w-0">
      <FormCombobox v-model="accountFilter" :options="accountOptions" label="Cuenta" placeholder="Buscar código o nombre…" />
    </div>

    <LoadingState v-if="isLoading" />
    <BaseCard v-else-if="!visible.length" class="block">
      <p class="py-6 text-center text-sm text-gray-500 dark:text-gray-400">Sin movimientos registrados en {{ periodName }}.</p>
    </BaseCard>
    <div v-else class="space-y-4">
      <BaseCard v-for="acc in pageRows" :key="acc.accountId" padding="none" class="block overflow-hidden">
        <button
          type="button"
          class="flex w-full flex-col gap-2 p-4 text-left sm:flex-row sm:items-center sm:justify-between"
          :aria-expanded="expanded.has(acc.accountId)"
          @click="toggle(acc.accountId)"
        >
          <span class="flex min-w-0 items-start gap-2">
            <AppIcon :icon="expanded.has(acc.accountId) ? 'lucide:chevron-down' : 'lucide:chevron-right'" :size="18" class="mt-0.5 shrink-0 text-gray-400" />
            <span class="min-w-0">
              <span class="font-mono font-semibold text-gray-800 dark:text-white/90">{{ acc.accountCode }}</span>
              <span class="ml-2 text-sm break-words text-gray-700 dark:text-gray-300">{{ acc.accountName }}</span>
            </span>
          </span>
          <span class="grid grid-cols-2 gap-3 pl-6 text-xs sm:grid-cols-4 sm:pl-0 sm:text-sm">
            <span><span class="block text-gray-400">Saldo anterior</span><span class="font-mono">{{ signed(summaryOf(acc as ContabilidadLibroMayorAccountDTO).opening) }}</span></span>
            <span><span class="block text-gray-400">Debe</span><span class="font-mono">{{ fmtPen(acc.totalDebit) }}</span></span>
            <span><span class="block text-gray-400">Haber</span><span class="font-mono">{{ fmtPen(acc.totalCredit) }}</span></span>
            <span><span class="block text-gray-400">Saldo final</span><span class="font-mono font-semibold">{{ signed(acc.balance) }}</span></span>
          </span>
        </button>
        <div v-if="expanded.has(acc.accountId)" class="border-t border-gray-200 dark:border-gray-800">
          <div class="flex flex-wrap justify-between gap-2 bg-gray-50 px-4 py-2 text-sm dark:bg-white/[0.03]">
            <span class="text-gray-600 dark:text-gray-300">Saldo anterior al {{ activePeriod ? `01/${String(activePeriod.month).padStart(2, '0')}/${activePeriod.year}` : '—' }}</span>
            <span class="font-mono font-semibold">{{ signed(summaryOf(acc as ContabilidadLibroMayorAccountDTO).opening) }}</span>
          </div>
          <DataTable :columns="lineColumns" :data="(acc as ContabilidadLibroMayorAccountDTO).lines" row-key="entryNumber" empty-text="Sin movimientos en el periodo.">
            <template #row="{ row }">
              <td class="px-4 py-2 text-sm whitespace-nowrap">{{ fmtDate((row as ContabilidadLibroMayorLineDTO).entryDate) }}</td>
              <td class="px-4 py-2 font-mono text-sm">{{ (row as ContabilidadLibroMayorLineDTO).entryNumber }}</td>
              <td class="px-4 py-2 text-sm">{{ (row as ContabilidadLibroMayorLineDTO).description }}</td>
              <td class="px-4 py-2 text-right font-mono text-sm">{{ toAmount((row as ContabilidadLibroMayorLineDTO).debit) ? fmtPen((row as ContabilidadLibroMayorLineDTO).debit) : '' }}</td>
              <td class="px-4 py-2 text-right font-mono text-sm">{{ toAmount((row as ContabilidadLibroMayorLineDTO).credit) ? fmtPen((row as ContabilidadLibroMayorLineDTO).credit) : '' }}</td>
              <td class="px-4 py-2 text-right font-mono text-sm font-semibold">{{ signed((row as ContabilidadLibroMayorLineDTO).runningBalance) }}</td>
            </template>
          </DataTable>
          <div class="flex flex-wrap justify-between gap-2 border-t border-gray-200 px-4 py-2 text-sm dark:border-gray-800">
            <span class="text-gray-600 dark:text-gray-300">
              Saldo anterior {{ signed(summaryOf(acc as ContabilidadLibroMayorAccountDTO).opening) }} + movimiento
              {{ signed(summaryOf(acc as ContabilidadLibroMayorAccountDTO).movement) }} =
            </span>
            <span class="font-mono font-semibold">Saldo final {{ signed(acc.balance) }}</span>
          </div>
        </div>
      </BaseCard>
      <BaseCard padding="none" class="block overflow-hidden">
        <BasePagination v-bind="pagination" @update:current-page="setPage" @update:page-size="setPageSize" />
      </BaseCard>
    </div>
  </div>
</template>
