<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate } from '@shared/utils/formatters'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { useContabilidadPeriodsList } from '../../../periodos/presentation/composables/useContabilidadPeriods'
import {
  useContabilidadInventoryExport,
  useContabilidadInventoryFormat131,
  useContabilidadInventoryItems,
  useContabilidadInventoryValuedBalance,
} from '../composables/useContabilidadInventory'
import type {
  ContabilidadInventoryValuedLineDTO,
  InventoryAccountComparisonDTO,
  InventoryFormat131LineDTO,
} from '../../domain/inventory.types'
import { FORMAT_131_HELP, VALUED_HELP } from '../../domain/inventory-labels'
import { formatInventoryAmount, formatQuantity, formatUnitCost, hasDifference } from '../../domain/inventory-format'

const route = useRoute()
const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()

const tabs = [
  { id: 'valorizado', label: 'Valorizado al cierre', icon: 'lucide:scale' },
  { id: 'formato-13-1', label: 'Formato 13.1', icon: 'lucide:file-spreadsheet' },
] as const
type Tab = (typeof tabs)[number]['id']
const activeTab = computed<Tab>({
  get: () => (route.query.tab === 'formato-13-1' ? 'formato-13-1' : 'valorizado'),
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

// Periodo (por defecto el activo)
const year = ref(activePeriod.value?.year ?? new Date().getFullYear())
const periodId = ref(activePeriod.value?.id ?? '')
watch(
  () => activePeriod.value?.id,
  (id) => {
    if (!id || periodId.value) return
    periodId.value = id
    year.value = activePeriod.value!.year
  },
)
const yearOptions = Array.from({ length: 6 }, (_, i) => {
  const y = new Date().getFullYear() - i
  return { value: y, label: String(y) }
})
const { data: periodsData } = useContabilidadPeriodsList(year)
const periodOptions = computed(() => (periodsData.value?.periods ?? []).map((p) => ({ value: p.id, label: p.label })))
watch(periodOptions, (opts) => {
  if (opts.length && !opts.some((o) => o.value === periodId.value)) periodId.value = opts[opts.length - 1]!.value
})

// ----------------------------------------------------------- Valorizado
const valuedParams = computed(() => ({ periodId: periodId.value || undefined }))
const { data: valued, isLoading: loadingValued, isFetching: fetchingValued, isError: valuedError, error: valuedErr } =
  useContabilidadInventoryValuedBalance(valuedParams)
const lines = computed(() => valued.value?.lines ?? [])
const byAccount = computed(() => valued.value?.byAccount ?? [])
const ledgerTotal = computed(() => byAccount.value.reduce((s, a) => s + Number(a.ledgerBalance), 0))
const diffTotal = computed(() => byAccount.value.reduce((s, a) => s + Number(a.difference), 0))
const accountsWithDiff = computed(() => byAccount.value.filter((a) => hasDifference(a.difference)).length)

const page = ref(1)
const pageSize = ref(20)
watch([periodId, pageSize], () => (page.value = 1))
const pagedLines = computed(() => lines.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const totalPages = computed(() => Math.max(1, Math.ceil(lines.value.length / pageSize.value)))

type VRow = ContabilidadInventoryValuedLineDTO
const valuedColumns = [
  { key: 'item', label: 'Ítem', sortable: true, sortAccessor: (r: unknown) => (r as VRow).itemCode },
  { key: 'account', label: 'Cuenta' },
  { key: 'method', label: 'Método', help: 'Método de costeo del ítem.' },
  { key: 'qty', label: 'Stock', align: 'right' as const },
  { key: 'cost', label: 'Costo unit.', align: 'right' as const, help: 'Valor ÷ cantidad al cierre.' },
  {
    key: 'value',
    label: 'Valor',
    align: 'right' as const,
    sortable: true,
    sortType: 'basic' as const,
    sortAccessor: (r: unknown) => Number((r as VRow).valuedBalance),
  },
]
type ARow = InventoryAccountComparisonDTO
const accountColumns = [
  { key: 'account', label: 'Cuenta' },
  { key: 'inventory', label: 'Según kárdex', align: 'right' as const, help: 'Suma del valor de los ítems de la cuenta según el kárdex.' },
  { key: 'ledger', label: 'Según contabilidad', align: 'right' as const, help: 'Saldo de la cuenta en el libro mayor a la misma fecha.' },
  { key: 'diff', label: 'Diferencia', align: 'right' as const, help: 'Kárdex − contabilidad. Debe ser cero.' },
]

// ----------------------------------------------------------- Formato 13.1
const format131ItemId = ref('')
const { data: itemsData } = useContabilidadInventoryItems(computed(() => ({ activeOnly: 'false' })))
const itemOptions = computed(() => [
  { value: '', label: 'Todos los ítems' },
  ...(itemsData.value?.items ?? []).map((i) => ({ value: i.id, label: `${i.code} — ${i.description}` })),
])
const {
  data: format131,
  isLoading: loading131,
  isError: error131,
  error: err131,
} = useContabilidadInventoryFormat131(
  computed(() => periodId.value || undefined),
  computed(() => format131ItemId.value || undefined),
  computed(() => activeTab.value === 'formato-13-1'),
)
const page131 = ref(1)
watch([periodId, format131ItemId], () => (page131.value = 1))
const lines131 = computed(() => format131.value?.lines ?? [])
const paged131 = computed(() => lines131.value.slice((page131.value - 1) * 25, page131.value * 25))
type FRow = InventoryFormat131LineDTO
const columns131 = [
  { key: 'item', label: 'Existencia', help: 'Código, descripción, tipo de existencia (tabla 5) y unidad (tabla 6).' },
  { key: 'date', label: 'Fecha' },
  { key: 'doc', label: 'Comprobante', help: 'Tipo (tabla 10), serie y número.' },
  { key: 'op', label: 'Operación', help: 'Tipo de operación (tabla 12).' },
  { key: 'in', label: 'Entradas', align: 'right' as const, help: 'Cantidad × costo unitario = costo total.' },
  { key: 'out', label: 'Salidas', align: 'right' as const, help: 'Cantidad × costo unitario = costo total.' },
  { key: 'balance', label: 'Saldo', align: 'right' as const, help: 'Cantidad, costo unitario y costo total del saldo.' },
]

// ----------------------------------------------------------- Exportar
const { exporting, exportValued, exportFormat131 } = useContabilidadInventoryExport()
function onExport() {
  if (!periodId.value) return
  if (activeTab.value === 'valorizado') void exportValued({ periodId: periodId.value })
  else void exportFormat131(periodId.value, format131ItemId.value || undefined)
}
const subtitle = computed(() => {
  if (activeTab.value === 'formato-13-1') return format131.value?.periodLabel ?? ''
  return valued.value ? `Al ${formatShortDate(valued.value.asOf)} · ${valued.value.label}` : ''
})
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:scale"
      title="Saldo valorizado"
      :subtitle="subtitle || 'Saldo de existencias al cierre del periodo'"
      :help-items="[...VALUED_HELP, { term: 'Formato 13.1', text: FORMAT_131_HELP }]"
    />

    <div class="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-end sm:p-4 dark:border-gray-800 dark:bg-white/3">
      <div class="grid grid-cols-2 gap-2 sm:flex">
        <FormSelect v-model="year" :options="yearOptions" class="sm:w-28" />
        <FormSelect v-model="periodId" :options="periodOptions" placeholder="Periodo" class="sm:w-44" />
      </div>
      <FormCombobox
        v-if="activeTab === 'formato-13-1'"
        v-model="format131ItemId"
        :options="itemOptions"
        placeholder="Todos los ítems"
        class="sm:w-80"
      />
      <BaseButton variant="outline" size="sm" class="sm:ml-auto" :loading="Boolean(exporting)" :disabled="!periodId" @click="onExport">
        <ExcelIcon class="h-4 w-4" />
        {{ activeTab === 'valorizado' ? 'Exportar' : 'Exportar formato 13.1' }}
      </BaseButton>
    </div>

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <!-- Valorizado al cierre -->
    <template v-if="activeTab === 'valorizado'">
      <BaseAlert v-if="valuedError" type="error" title="No se pudo cargar el valorizado">{{ getApiErrorMessage(valuedErr) }}</BaseAlert>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': fetchingValued }">
        <StatsCard compact title="Valor según kárdex" help="Stock × costo de todos los ítems al último día del periodo." :value="formatInventoryAmount(valued?.totalValue)" :loading="loadingValued">
          <template #icon><AppIcon icon="lucide:warehouse" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Según contabilidad" help="Saldo de las cuentas de existencias (20 a 28) a la misma fecha." :value="formatInventoryAmount(ledgerTotal)" :loading="loadingValued">
          <template #icon><AppIcon icon="lucide:book-open" :size="20" /></template>
        </StatsCard>
        <StatsCard
          compact
          title="Diferencia"
          help="Kárdex − contabilidad. Si no es cero, revise asientos manuales en las cuentas de existencias o movimientos sin asiento."
          :value="hasDifference(diffTotal) ? formatInventoryAmount(diffTotal) : 'Cuadra'"
          :subtitle="accountsWithDiff ? `${accountsWithDiff} cuenta(s) con diferencia` : undefined"
          :loading="loadingValued"
        >
          <template #icon>
            <AppIcon
              :icon="hasDifference(diffTotal) ? 'lucide:triangle-alert' : 'lucide:circle-check'"
              :size="20"
              :class="hasDifference(diffTotal) ? 'text-warning-600!' : 'text-success-600!'"
            />
          </template>
        </StatsCard>
        <StatsCard compact title="Ítems con saldo" help="Ítems con stock o valor distinto de cero al cierre." :value="String(lines.length)" :loading="loadingValued">
          <template #icon><AppIcon icon="lucide:package" :size="20" /></template>
        </StatsCard>
      </div>

      <FormSectionCard title="Cuadre por cuenta" :help-items="VALUED_HELP">
        <div class="-m-4 sm:-m-6">
          <DataTable :columns="accountColumns" :data="byAccount" :loading="loadingValued" row-key="accountId" empty-text="Sin cuentas de existencias con saldo.">
            <template #row="{ row }">
              <td class="px-4 py-3 text-sm">
                <span class="tabular-nums">{{ (row as ARow).accountCode }}</span>
                <span class="block text-theme-xs text-gray-500 dark:text-gray-400">{{ (row as ARow).accountName }}</span>
              </td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatInventoryAmount((row as ARow).inventoryValue) }}</td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatInventoryAmount((row as ARow).ledgerBalance) }}</td>
              <td
                class="px-4 py-3 text-right text-sm font-semibold tabular-nums"
                :class="hasDifference((row as ARow).difference) ? 'text-error-600 dark:text-error-400' : 'text-success-600 dark:text-success-400'"
              >
                <span class="inline-flex items-center gap-1">
                  <AppIcon v-if="hasDifference((row as ARow).difference)" icon="lucide:triangle-alert" :size="13" />
                  {{ hasDifference((row as ARow).difference) ? formatInventoryAmount((row as ARow).difference) : 'Cuadra' }}
                </span>
              </td>
            </template>
          </DataTable>
        </div>
      </FormSectionCard>

      <BaseCard padding="none" class="block overflow-hidden">
        <DataTable :columns="valuedColumns" :data="pagedLines" :loading="loadingValued" row-key="itemId" empty-text="Sin ítems con saldo al cierre.">
          <template #row="{ row }">
            <td class="px-4 py-3 text-sm">
              <span class="font-medium text-gray-800 dark:text-white/90">{{ (row as VRow).itemCode }}</span>
              <span class="block text-gray-500 dark:text-gray-400">{{ (row as VRow).description }}</span>
            </td>
            <td class="px-4 py-3 text-sm tabular-nums">{{ (row as VRow).accountCode }}</td>
            <td class="px-4 py-3 text-sm">{{ (row as VRow).costMethod === 'PEPS' ? 'PEPS' : 'Promedio' }}</td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatQuantity((row as VRow).quantityOnHand, (row as VRow).unit) }}</td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatUnitCost((row as VRow).avgUnitCost) }}</td>
            <td class="px-4 py-3 text-right text-sm font-semibold tabular-nums">{{ formatInventoryAmount((row as VRow).valuedBalance) }}</td>
          </template>
          <template v-if="lines.length" #footer>
            <tr class="bg-gray-50 font-semibold dark:bg-gray-900">
              <td class="px-4 py-3 text-sm" colspan="5">Total</td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ formatInventoryAmount(valued?.totalValue) }}</td>
            </tr>
          </template>
        </DataTable>
        <BasePagination
          v-if="lines.length > pageSize"
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total-pages="totalPages"
          :total-items="lines.length"
          show-page-size
          :page-size-options="[20, 50, 100]"
        />
      </BaseCard>
    </template>

    <!-- Formato 13.1 -->
    <template v-else>
      <BaseAlert v-if="error131" type="error" title="No se pudo cargar el formato 13.1">{{ getApiErrorMessage(err131) }}</BaseAlert>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatsCard compact title="Costo de entradas" help="Total del costo de las entradas del periodo." :value="formatInventoryAmount(format131?.totals.totalCostIn)" :loading="loading131">
          <template #icon><AppIcon icon="lucide:arrow-down-to-line" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Costo de salidas" help="Total del costo de las salidas del periodo." :value="formatInventoryAmount(format131?.totals.totalCostOut)" :loading="loading131">
          <template #icon><AppIcon icon="lucide:arrow-up-from-line" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Saldo final" help="Valor del inventario al cierre del periodo." :value="formatInventoryAmount(format131?.totals.closingValue)" :loading="loading131">
          <template #icon><AppIcon icon="lucide:warehouse" :size="20" /></template>
        </StatsCard>
      </div>

      <FormSectionCard title="Registro de inventario permanente valorizado" :subtitle="format131 ? `${format131.ruc} · ${format131.legalName}` : undefined" :help="FORMAT_131_HELP">
        <div class="-m-4 sm:-m-6">
          <DataTable :columns="columns131" :data="paged131" :loading="loading131" row-key="correlative" empty-text="Sin movimientos en el periodo.">
            <template #row="{ row }">
              <td class="px-4 py-3 text-sm" :class="{ 'bg-gray-50 dark:bg-gray-900': (row as FRow).isOpening }">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ (row as FRow).itemCode }}</span>
                <span class="block text-gray-500 dark:text-gray-400">{{ (row as FRow).itemDescription }}</span>
                <span class="block text-theme-xs text-gray-400 dark:text-gray-500">
                  Tabla 5: {{ (row as FRow).stockType }} · {{ (row as FRow).unitCode }}
                </span>
              </td>
              <td class="px-4 py-3 text-sm whitespace-nowrap">{{ (row as FRow).isOpening ? 'Saldo inicial' : formatShortDate((row as FRow).documentDate) }}</td>
              <td class="px-4 py-3 text-sm">
                {{ (row as FRow).documentType }} {{ [(row as FRow).documentSeries, (row as FRow).documentNumber].filter(Boolean).join('-') }}
              </td>
              <td class="px-4 py-3 text-sm">
                {{ (row as FRow).operationType }}
                <span class="block text-theme-xs text-gray-500 dark:text-gray-400">{{ (row as FRow).operationTypeLabel }}</span>
              </td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">
                <template v-if="Number((row as FRow).qtyIn)">
                  {{ formatQuantity((row as FRow).qtyIn) }} × {{ formatUnitCost((row as FRow).unitCostIn) }}
                  <span class="block font-medium">{{ formatInventoryAmount((row as FRow).totalCostIn) }}</span>
                </template>
                <span v-else class="text-gray-300 dark:text-gray-600">—</span>
              </td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">
                <template v-if="Number((row as FRow).qtyOut)">
                  {{ formatQuantity((row as FRow).qtyOut) }} × {{ formatUnitCost((row as FRow).unitCostOut) }}
                  <span class="block font-medium">{{ formatInventoryAmount((row as FRow).totalCostOut) }}</span>
                </template>
                <span v-else class="text-gray-300 dark:text-gray-600">—</span>
              </td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">
                {{ formatQuantity((row as FRow).qtyBalance) }} × {{ formatUnitCost((row as FRow).unitCostBalance) }}
                <span class="block font-semibold">{{ formatInventoryAmount((row as FRow).totalCostBalance) }}</span>
              </td>
            </template>
          </DataTable>
          <BasePagination
            v-if="lines131.length > 25"
            v-model:current-page="page131"
            :total-pages="Math.ceil(lines131.length / 25)"
            :total-items="lines131.length"
            :page-size="25"
          />
        </div>
      </FormSectionCard>
    </template>
  </div>
</template>
