<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatContabilidadDate, formatRate } from '../../../../presentation/utils/contabilidad-format'
import {
  FUNCTIONAL_CURRENCY,
  useContabilidadCurrencies,
} from '../../../../presentation/composables/useContabilidadCurrencies'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import {
  useContabilidadDeleteExchangeRate,
  useContabilidadExchangeRates,
} from '../composables/useContabilidadExchangeRates'
import {
  CONTABILIDAD_FX_SOURCE_LABELS,
  DEFAULT_CURRENCY_CODE,
  type ContabilidadExchangeRateDTO,
} from '../../domain/exchange-rate.types'
import { TIPOS_CAMBIO_COLUMN_HELP, TIPOS_CAMBIO_HELP, TIPOS_CAMBIO_KPI_HELP } from '../labels'
import ContabilidadTipoCambioFormModal from '../components/ContabilidadTipoCambioFormModal.vue'
import ContabilidadResolverTipoCambioModal from '../components/ContabilidadResolverTipoCambioModal.vue'

const { canWrite, filterActions } = useApplicationAccess('contabilidad')

const today = toCalendarDateString()
const fromDate = ref(`${today.slice(0, 7)}-01`)
const toDate = ref(today)
const currencyFilter = ref(DEFAULT_CURRENCY_CODE)

const listParams = computed(() => ({
  fromDate: fromDate.value || undefined,
  toDate: toDate.value || undefined,
  currencyCode: currencyFilter.value || undefined,
}))
const { data, isLoading, isError, error, refetch } = useContabilidadExchangeRates(listParams)
const rows = computed(() =>
  [...(data.value?.rates ?? [])].sort((a, b) => b.rateDate.localeCompare(a.rateDate) || a.currencyCode.localeCompare(b.currencyCode)),
)

const { data: currencies } = useContabilidadCurrencies()
const currencyOptions = computed(() => {
  const list = (currencies.value ?? []).filter((c) => c.code !== FUNCTIONAL_CURRENCY)
  const opts = list.length
    ? list.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))
    : [
        { value: 'USD', label: 'USD — Dólar estadounidense' },
        { value: 'EUR', label: 'EUR — Euro' },
      ]
  return opts
})
const currencyFilterOptions = computed(() => [{ value: '', label: 'Todas las monedas' }, ...currencyOptions.value])

const latest = computed(() => rows.value[0] ?? null)

const page = ref(1)
const pageSize = ref(20)
watch(listParams, () => (page.value = 1))
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize.value)))
const pagedRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

const columns: DataTableColumn[] = [
  { key: 'rateDate', label: 'Fecha', help: TIPOS_CAMBIO_COLUMN_HELP.rateDate, card: 'title' },
  { key: 'currencyCode', label: 'Moneda' },
  { key: 'buyRate', label: 'Compra', align: 'right', help: TIPOS_CAMBIO_COLUMN_HELP.buyRate },
  { key: 'sellRate', label: 'Venta', align: 'right', help: TIPOS_CAMBIO_COLUMN_HELP.sellRate },
  { key: 'source', label: 'Fuente', help: TIPOS_CAMBIO_COLUMN_HELP.source },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
]

const formOpen = ref(false)
const resolverOpen = ref(false)
const editing = ref<ContabilidadExchangeRateDTO | null>(null)
function openNew() {
  editing.value = null
  formOpen.value = true
}
const { mutate: deleteRate } = useContabilidadDeleteExchangeRate()
async function confirmDelete(r: ContabilidadExchangeRateDTO) {
  const ok = await markapAlert.confirmDanger({
    title: 'Eliminar tipo de cambio',
    text: `Se eliminará el TC ${r.currencyCode} del ${formatContabilidadDate(r.rateDate)}. Los comprobantes y asientos ya registrados conservan el tipo de cambio que guardaron; los nuevos usarán el último publicado antes de esa fecha. Queda registrado en auditoría.`,
    confirmText: 'Eliminar',
  })
  if (ok) deleteRate(r.id)
}

function rowActions(r: ContabilidadExchangeRateDTO): ActionItem[] {
  return filterActions([
    { label: 'Corregir', icon: 'lucide:pencil', onClick: () => { editing.value = r; formOpen.value = true } },
    { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, separator: true, onClick: () => void confirmDelete(r) },
  ])
}

const sourceLabel = (s: string | null) => (s ? (CONTABILIDAD_FX_SOURCE_LABELS[s] ?? s) : '—')

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `tipos_cambio_${today}`,
    sheetName: 'Tipos de cambio',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Moneda', key: 'currency', width: 10 },
      { header: 'Compra', key: 'buy', width: 12 },
      { header: 'Venta', key: 'sell', width: 12 },
      { header: 'Fuente', key: 'source', width: 12 },
    ],
    rows: rows.value.map((r) => ({
      date: formatContabilidadDate(r.rateDate),
      currency: r.currencyCode,
      buy: Number(r.buyRate),
      sell: Number(r.sellRate),
      source: sourceLabel(r.source),
    })),
  })
}

const asRate = (r: unknown) => r as ContabilidadExchangeRateDTO
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Tipos de cambio" :help-items="TIPOS_CAMBIO_HELP.page">
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton variant="outline" icon="lucide:search-check" @click="resolverOpen = true">Consultar TC</BaseButton>
          <BaseButton v-if="canWrite" class="col-span-2" variant="primary" icon="lucide:plus" @click="openNew">Registrar TC</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Compra" :value="latest ? formatRate(latest.buyRate) : '—'" :subtitle="latest?.currencyCode" :help="TIPOS_CAMBIO_KPI_HELP.buy" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-down-to-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Venta" :value="latest ? formatRate(latest.sellRate) : '—'" :subtitle="latest?.currencyCode" :help="TIPOS_CAMBIO_KPI_HELP.sell" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-up-from-line" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Última publicación" :value="latest ? formatContabilidadDate(latest.rateDate) : '—'" :help="TIPOS_CAMBIO_KPI_HELP.date" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Registros" :value="String(rows.length)" subtitle="en el rango" :help="TIPOS_CAMBIO_KPI_HELP.count" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:list" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard v-if="isError" padding="lg" class="block space-y-3 text-center">
      <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudieron cargar los tipos de cambio</p>
      <p class="text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <BaseCard v-else padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" row-key="id" empty-text="No hay tipos de cambio en este rango.">
        <template #toolbar>
          <div class="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
            <FormInput v-model="fromDate" type="date" label="Desde" size="sm" />
            <FormInput v-model="toDate" type="date" label="Hasta" size="sm" />
            <FormSelect v-model="currencyFilter" label="Moneda" size="sm" :options="currencyFilterOptions" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm text-gray-800 dark:text-white/90">{{ formatContabilidadDate(asRate(row).rateDate) }}</td>
          <td class="px-4 py-3"><Badge variant="info">{{ asRate(row).currencyCode }}</Badge></td>
          <td class="px-4 py-3 text-right font-mono text-sm tabular-nums">{{ formatRate(asRate(row).buyRate) }}</td>
          <td class="px-4 py-3 text-right font-mono text-sm tabular-nums">{{ formatRate(asRate(row).sellRate) }}</td>
          <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ sourceLabel(asRate(row).source) }}</td>
          <td class="px-4 py-3 text-right"><ActionsDropdown :items="rowActions(asRate(row))" /></td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination
          :current-page="page"
          :total-pages="totalPages"
          :total-items="rows.length"
          :page-size="pageSize"
          show-page-size
          @update:current-page="page = $event"
          @update:page-size="(s) => { pageSize = s; page = 1 }"
        />
      </div>
    </BaseCard>

    <ContabilidadTipoCambioFormModal
      v-model:open="formOpen"
      :rate="editing"
      :currency-options="currencyOptions"
      :default-currency="currencyFilter || DEFAULT_CURRENCY_CODE"
    />
    <ContabilidadResolverTipoCambioModal v-model:open="resolverOpen" :currency-options="currencyOptions" />
  </div>
</template>
