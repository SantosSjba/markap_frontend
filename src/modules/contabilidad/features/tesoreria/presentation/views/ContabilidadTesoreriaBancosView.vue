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
import { sumBy } from '../../../../domain/document-rules'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import type { ContabilidadBankAccountDTO } from '../../domain/treasury.types'
import { useContabilidadBankAccounts, useContabilidadUpdateBankAccount } from '../composables/useContabilidadTreasury'
import ContabilidadCuentaBancariaFormModal from '../components/ContabilidadCuentaBancariaFormModal.vue'
import ContabilidadMovimientoFormModal from '../components/ContabilidadMovimientoFormModal.vue'
import ContabilidadTransferenciaFormModal from '../components/ContabilidadTransferenciaFormModal.vue'
import ContabilidadTreasuryLedgerNotice from '../components/ContabilidadTreasuryLedgerNotice.vue'
import { hasLedgerDifference, treasuryLedgerSummary } from '../../domain/treasury-rules'
/** Cuentas bancarias: saldos en su moneda y en soles, alta/edición y accesos a movimientos y conciliación. */

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const { data, isFetching, isError, error, refetch } = useContabilidadBankAccounts()
const all = computed(() => data.value?.bankAccounts ?? [])

const searchInput = ref('')
const stateFilter = ref('ACTIVE')
const currencyFilter = ref('')
const filtered = computed(() => {
  const term = searchInput.value.trim().toLowerCase()
  return all.value.filter((b) => {
    if (stateFilter.value === 'ACTIVE' && !b.isActive) return false
    if (stateFilter.value === 'INACTIVE' && b.isActive) return false
    if (currencyFilter.value && b.currency !== currencyFilter.value) return false
    return !term || `${b.code} ${b.bankName} ${b.accountNumber} ${b.cci ?? ''}`.toLowerCase().includes(term)
  })
})
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [searchInput.value, stateFilter.value, currencyFilter.value])

const active = computed(() => all.value.filter((b) => b.isActive))
const penOf = (b: ContabilidadBankAccountDTO) => Number(b.balancePen ?? (b.currency === 'PEN' ? b.balance : 0))
const totalPen = computed(() => sumBy(active.value, penOf))
const ledger = computed(() =>
  treasuryLedgerSummary(all.value.map((b) => ({ accountId: b.accountId, isActive: b.isActive, balancePen: penOf(b), ledgerBalance: b.ledgerBalance }))),
)
/** Saldos agrupados por moneda (en su moneda). */
const byCurrency = computed(() => {
  const map = new Map<string, number>()
  for (const b of active.value) map.set(b.currency, (map.get(b.currency) ?? 0) + Number(b.balance))
  return [...map.entries()].sort(([a], [b]) => (a === 'PEN' ? -1 : b === 'PEN' ? 1 : a.localeCompare(b)))
})
const currencyOptions = computed(() => [
  { value: '', label: 'Todas las monedas' },
  ...[...new Set(all.value.map((b) => b.currency))].map((c) => ({ value: c, label: c })),
])
const STATE_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'ACTIVE', label: 'Activas' },
  { value: 'INACTIVE', label: 'Inactivas' },
]
const activeFilterCount = computed(() => (stateFilter.value !== 'ACTIVE' ? 1 : 0) + (currencyFilter.value ? 1 : 0))

const columns = [
  { key: 'bankName', label: 'Banco' },
  { key: 'accountNumber', label: 'Cuenta', help: 'Número de cuenta y CCI (código interbancario de 20 dígitos).' },
  { key: 'currency', label: 'Moneda' },
  { key: 'balance', label: 'Saldo', align: 'right' as const, help: 'Saldo en la moneda de la cuenta según los movimientos vigentes; debajo, su equivalente en soles al TC de cada movimiento.' },
  { key: 'ledgerBalance', label: 'Contable', align: 'right' as const, help: 'Saldo en soles de la cuenta contable (libro mayor), el mismo del inicio y del balance. Si difiere del saldo, hay movimientos registrados por asientos manuales. * La cuenta contable la comparten varias cuentas bancarias o cajas: el saldo es del conjunto.' },
  { key: 'actions', label: '', align: 'right' as const },
]

const formOpen = ref(false)
const editing = ref<ContabilidadBankAccountDTO | null>(null)
const update = useContabilidadUpdateBankAccount()
const movementOpen = ref(false)
const movementType = ref<'IN' | 'OUT'>('IN')
const movementAccount = ref<string | null>(null)
const transferOpen = ref(false)

function openMovement(b: ContabilidadBankAccountDTO, t: 'IN' | 'OUT') {
  movementAccount.value = b.id
  movementType.value = t
  movementOpen.value = true
}

function actions(b: ContabilidadBankAccountDTO): ActionItem[] {
  const items: ActionItem[] = [
    { label: 'Ver movimientos', icon: 'lucide:list', onClick: () => void router.push({ name: 'contabilidad-tesoreria-movimientos', query: { bankAccountId: b.id } }) },
    { label: 'Conciliar', icon: 'lucide:check-check', onClick: () => void router.push({ name: 'contabilidad-tesoreria-conciliaciones', query: { bankAccountId: b.id } }) },
  ]
  if (!canWrite.value) return items
  if (b.isActive) {
    items.push(
      { label: 'Registrar ingreso', icon: 'lucide:arrow-down-left', separator: true, onClick: () => openMovement(b, 'IN') },
      { label: 'Registrar egreso', icon: 'lucide:arrow-up-right', onClick: () => openMovement(b, 'OUT') },
    )
  }
  items.push(
    {
      label: 'Editar',
      icon: 'lucide:pencil',
      separator: true,
      onClick: () => {
        editing.value = b
        formOpen.value = true
      },
    },
    {
      label: b.isActive ? 'Desactivar' : 'Activar',
      icon: b.isActive ? 'lucide:power-off' : 'lucide:power',
      onClick: () => void update.mutateAsync({ id: b.id, body: { isActive: !b.isActive } }).catch(() => undefined),
    },
  )
  return items
}
function openNew() {
  editing.value = null
  formOpen.value = true
}
const asRow = (r: unknown) => r as ContabilidadBankAccountDTO

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: 'contabilidad_bancos',
    sheetName: 'Bancos',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Banco', key: 'bank', width: 22 },
      { header: 'Número de cuenta', key: 'number', width: 22 },
      { header: 'CCI', key: 'cci', width: 24 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'Saldo (moneda)', key: 'balance', width: 16 },
      { header: 'Saldo (S/)', key: 'pen', width: 16 },
      { header: 'Estado', key: 'state', width: 10 },
    ],
    rows: filtered.value.map((b) => ({
      code: b.code,
      bank: b.bankName,
      number: b.accountNumber,
      cci: b.cci ?? '',
      currency: b.currency,
      balance: Number(b.balance),
      pen: penOf(b),
      state: b.isActive ? 'Activa' : 'Inactiva',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Bancos"
      subtitle="Cuentas bancarias de la empresa y sus saldos."
      help="Cada cuenta lleva su saldo en su propia moneda. El equivalente en soles se calcula al tipo de cambio de cada movimiento; la revaluación al cierre se hace en Cierre mensual."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <template v-if="canWrite">
            <BaseButton variant="outline" icon="lucide:arrow-left-right" class="flex-1 justify-center sm:flex-none" @click="transferOpen = true">Transferir</BaseButton>
            <BaseButton variant="primary" icon="lucide:plus" class="flex-1 justify-center sm:flex-none" @click="openNew">Nueva cuenta</BaseButton>
          </template>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Total en soles" help="Suma de los saldos de las cuentas activas expresados en soles (moneda extranjera al TC de cada movimiento), según sus movimientos de tesorería." :value="formatMoney(totalPen, 'PEN')" :subtitle="`${active.length} ${active.length === 1 ? 'cuenta activa' : 'cuentas activas'}`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:landmark" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Saldo contable"
        help="Saldo en soles de las cuentas contables de bancos en el libro mayor (el mismo del inicio y del balance). Si difiere del total en soles, hay movimientos registrados por asientos manuales."
        :value="ledger.hasLedger ? formatMoney(ledger.ledger, 'PEN') : '—'"
        :subtitle="ledger.hasLedger && hasLedgerDifference(ledger.difference) ? `Dif. ${formatMoney(ledger.difference, 'PEN')}` : undefined"
        :loading="isFetching && !data"
      >
        <template #icon><AppIcon icon="lucide:book-open" :size="20" /></template>
      </StatsCard>
      <StatsCard
        v-for="[cur, amount] in byCurrency"
        :key="cur"
        compact
        :title="`Saldo en ${cur}`"
        :help="`Suma de los saldos de las cuentas activas en ${cur}, en su moneda.`"
        :value="formatMoney(amount, cur)"
        :subtitle="`${active.filter((b) => b.currency === cur).length} ${active.filter((b) => b.currency === cur).length === 1 ? 'cuenta' : 'cuentas'}`"
      >
        <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
      </StatsCard>
    </div>

    <ContabilidadTreasuryLedgerNotice v-if="ledger.hasLedger" :treasury="ledger.treasury" :ledger="ledger.ledger" :difference="ledger.difference" treasury-label="el total en soles" />

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="isFetching && !data" empty-text="No hay cuentas bancarias con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por banco, número o CCI…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.bancos.filtros" @clear="stateFilter = 'ACTIVE'; currencyFilter = ''">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormSelect :model-value="stateFilter" label="Estado" :options="STATE_OPTIONS" @update:model-value="stateFilter = ($event as string | null) ?? ''" />
                <FormSelect :model-value="currencyFilter" label="Moneda" :options="currencyOptions" @update:model-value="currencyFilter = ($event as string | null) ?? ''" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3 text-sm">
              <div class="font-medium text-gray-800 dark:text-white/90">{{ asRow(row).bankName }}</div>
              <div class="text-xs text-gray-500">{{ asRow(row).code }}</div>
              <Badge v-if="!asRow(row).isActive" variant="neutral" class="mt-1">Inactiva</Badge>
            </td>
            <td class="px-4 py-3 text-sm">
              <div class="font-mono whitespace-nowrap">{{ asRow(row).accountNumber }}</div>
              <div v-if="asRow(row).cci" class="font-mono text-xs whitespace-nowrap text-gray-500">CCI {{ asRow(row).cci }}</div>
            </td>
            <td class="px-4 py-3 text-sm">{{ asRow(row).currency }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm font-medium tabular-nums" :class="Number(asRow(row).balance) < 0 ? 'text-error-600' : ''">
              {{ formatMoney(asRow(row).balance, asRow(row).currency) }}
              <span v-if="asRow(row).currency !== 'PEN'" class="block text-xs font-normal text-gray-500">{{ formatMoney(penOf(asRow(row)), 'PEN') }}</span>
            </td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm tabular-nums">
              <template v-if="asRow(row).ledgerBalance != null">
                {{ formatMoney(asRow(row).ledgerBalance, 'PEN') }}{{ asRow(row).ledgerAccountShared ? '*' : '' }}
                <span v-if="hasLedgerDifference(asRow(row).ledgerDifference)" class="block text-xs text-warning-600 dark:text-warning-400">
                  Dif. {{ formatMoney(asRow(row).ledgerDifference ?? 0, 'PEN') }}
                </span>
              </template>
              <span v-else class="text-gray-400">—</span>
            </td>
            <td class="px-4 py-3 text-right"><ActionsDropdown :items="actions(asRow(row))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadCuentaBancariaFormModal v-model:open="formOpen" :initial="editing" />
    <ContabilidadMovimientoFormModal v-model:open="movementOpen" :movement-type="movementType" source-type="BANK" :account-id="movementAccount" />
    <ContabilidadTransferenciaFormModal v-model:open="transferOpen" />
  </div>
</template>
