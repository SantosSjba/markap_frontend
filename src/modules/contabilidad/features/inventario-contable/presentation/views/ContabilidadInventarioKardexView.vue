<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate, toCalendarDateString } from '@shared/utils/formatters'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { useContabilidadInventoryItems, useContabilidadInventoryKardex } from '../composables/useContabilidadInventory'
import { INVENTORY_DOCUMENT_TYPE_LABELS, type InventoryKardexWindow } from '../../domain/inventory.types'
import { KARDEX_HELP } from '../../domain/inventory-labels'
import { documentLabel, formatInventoryAmount, formatQuantity, formatUnitCost } from '../../domain/inventory-format'

const route = useRoute()
const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()

const itemId = computed<string>({
  get: () => (typeof route.query.itemId === 'string' ? route.query.itemId : ''),
  set: (v) => void router.replace({ query: { ...route.query, itemId: v || undefined } }),
})
const { data: itemsData, isLoading: loadingItems } = useContabilidadInventoryItems(computed(() => ({ activeOnly: 'false' })))
const itemOptions = computed(() =>
  (itemsData.value?.items ?? []).map((i) => ({ value: i.id, label: `${i.code} — ${i.description}` })),
)

// Ventana del kárdex
const rangeTabs = [
  { id: 'periodo' as const, label: 'Periodo activo', icon: 'lucide:calendar' },
  { id: 'rango' as const, label: 'Rango de fechas', icon: 'lucide:calendar-range' },
  { id: 'todo' as const, label: 'Todo', icon: 'lucide:infinity' },
]
const rangeMode = ref<'periodo' | 'rango' | 'todo'>('periodo')
const dateFrom = ref('')
const dateTo = ref('')
watch(
  () => activePeriod.value?.id,
  () => {
    const p = activePeriod.value
    if (!p || dateFrom.value) return
    dateFrom.value = `${p.year}-${String(p.month).padStart(2, '0')}-01`
    dateTo.value = toCalendarDateString()
  },
  { immediate: true },
)
const kardexWindow = computed<InventoryKardexWindow>(() => {
  if (rangeMode.value === 'periodo') return activePeriod.value ? { periodId: activePeriod.value.id } : {}
  if (rangeMode.value === 'rango') return { dateFrom: dateFrom.value || undefined, dateTo: dateTo.value || undefined }
  return {}
})

const { data, isLoading, isFetching, isError, error } = useContabilidadInventoryKardex(
  computed(() => itemId.value || undefined),
  kardexWindow,
)
const item = computed(() => data.value?.item)
const lines = computed(() => data.value?.lines ?? [])
const unit = computed(() => item.value?.unit)

const windowLabel = computed(() => {
  const d = data.value
  if (!d) return ''
  if (!d.dateFrom && !d.dateTo) return 'Todo el historial'
  return `${d.dateFrom ? formatShortDate(d.dateFrom) : 'Inicio'} – ${d.dateTo ? formatShortDate(d.dateTo) : 'hoy'}`
})
const totals = computed(() => ({
  qtyIn: lines.value.reduce((s, l) => s + Number(l.qtyIn || 0), 0),
  totalIn: lines.value.reduce((s, l) => s + Number(l.totalIn || 0), 0),
  qtyOut: lines.value.reduce((s, l) => s + Number(l.qtyOut || 0), 0),
  totalOut: lines.value.reduce((s, l) => s + Number(l.totalOut || 0), 0),
}))

function docText(l: { documentType: string | null; documentSeries: string | null; documentNumber: string | null }) {
  const doc = documentLabel(l.documentSeries, l.documentNumber)
  if (!l.documentType) return doc
  const type = INVENTORY_DOCUMENT_TYPE_LABELS[l.documentType] ?? l.documentType
  return doc === '—' ? type : `${type} ${doc}`
}
function goJournal(id: string | null) {
  if (id) void router.push({ name: 'contabilidad-asiento-detalle', params: { id } })
}
const zeroIfEmpty = (v: string) => (Number(v) ? v : null)

const { isExporting, exportToExcel } = useExcelExport()
function exportExcel() {
  const d = data.value
  if (!d) return
  const row = (
    date: string,
    concept: string,
    doc: string,
    v: { qi?: string; ci?: string; ti?: string; qo?: string; co?: string; to?: string; qb: string; cb: string; tb: string },
  ) => ({
    date,
    concept,
    doc,
    qi: v.qi ? Number(v.qi) : '',
    ci: v.ci ? Number(v.ci) : '',
    ti: v.ti ? Number(v.ti) : '',
    qo: v.qo ? Number(v.qo) : '',
    co: v.co ? Number(v.co) : '',
    to: v.to ? Number(v.to) : '',
    qb: Number(v.qb),
    cb: Number(v.cb),
    tb: Number(v.tb),
  })
  void exportToExcel({
    fileName: `kardex-${d.item.code}.xlsx`,
    sheetName: 'Kárdex',
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Concepto', key: 'concept', width: 30 },
      { header: 'Comprobante', key: 'doc', width: 22 },
      { header: 'Entrada cant.', key: 'qi', width: 12 },
      { header: 'Entrada C.U.', key: 'ci', width: 12 },
      { header: 'Entrada total', key: 'ti', width: 14 },
      { header: 'Salida cant.', key: 'qo', width: 12 },
      { header: 'Salida C.U.', key: 'co', width: 12 },
      { header: 'Salida total', key: 'to', width: 14 },
      { header: 'Saldo cant.', key: 'qb', width: 12 },
      { header: 'Saldo C.U.', key: 'cb', width: 12 },
      { header: 'Saldo total', key: 'tb', width: 14 },
    ],
    rows: [
      row(d.dateFrom ? formatShortDate(d.dateFrom) : '', 'Saldo inicial', '', { qb: d.opening.quantity, cb: d.opening.unitCost, tb: d.opening.value }),
      ...d.lines.map((l) =>
        row(formatShortDate(l.movementDate), l.reasonLabel, docText(l), {
          qi: zeroIfEmpty(l.qtyIn) ?? undefined,
          ci: zeroIfEmpty(l.qtyIn) ? l.unitCostIn : undefined,
          ti: zeroIfEmpty(l.qtyIn) ? l.totalIn : undefined,
          qo: zeroIfEmpty(l.qtyOut) ?? undefined,
          co: zeroIfEmpty(l.qtyOut) ? l.unitCostOut : undefined,
          to: zeroIfEmpty(l.qtyOut) ? l.totalOut : undefined,
          qb: l.runningQuantity,
          cb: l.runningUnitCost,
          tb: l.runningValue,
        }),
      ),
      row(d.dateTo ? formatShortDate(d.dateTo) : '', 'Saldo final', '', { qb: d.closing.quantity, cb: d.closing.unitCost, tb: d.closing.value }),
    ],
  })
}
</script>

<template>
  <div class="w-full space-y-5">
    <PageHeader
      icon="lucide:scroll-text"
      title="Kárdex valorizado"
      :subtitle="item ? `${item.code} · ${item.description}` : 'Entradas, salidas y saldo de cada ítem'"
      :help-items="KARDEX_HELP"
    />

    <div class="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:p-4 lg:flex-row lg:items-end dark:border-gray-800 dark:bg-white/3">
      <FormCombobox
        v-model="itemId"
        label="Ítem"
        :options="itemOptions"
        :loading="loadingItems"
        placeholder="Buscar por código o descripción…"
        class="lg:w-96"
      />
      <BaseTabs v-model="rangeMode" :tabs="rangeTabs" variant="segmented" />
      <template v-if="rangeMode === 'rango'">
        <div class="grid grid-cols-2 gap-2">
          <FormInput v-model="dateFrom" type="date" label="Desde" />
          <FormInput v-model="dateTo" type="date" label="Hasta" />
        </div>
      </template>
      <BaseButton variant="outline" size="sm" class="lg:ml-auto" :loading="isExporting" :disabled="!data" @click="exportExcel">
        <ExcelIcon class="h-4 w-4" />
        Exportar
      </BaseButton>
    </div>

    <BaseAlert v-if="!itemId" type="info">Elija un ítem para ver su kárdex.</BaseAlert>
    <LoadingState v-else-if="isLoading" />
    <BaseAlert v-else-if="isError" type="error" title="No se pudo cargar el kárdex">{{ getApiErrorMessage(error) }}</BaseAlert>

    <template v-else-if="data && item">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" :class="{ 'opacity-60': isFetching }">
        <StatsCard compact title="Saldo inicial" help="Cantidad y valor antes de la fecha inicial." :value="formatInventoryAmount(data.opening.value)" :subtitle="formatQuantity(data.opening.quantity, unit)">
          <template #icon><AppIcon icon="lucide:log-in" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Entradas" help="Total de entradas vigentes en la ventana." :value="formatInventoryAmount(totals.totalIn)" :subtitle="formatQuantity(totals.qtyIn, unit)">
          <template #icon><AppIcon icon="lucide:arrow-down-to-line" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Salidas" help="Costo de las salidas vigentes en la ventana, según el método del ítem." :value="formatInventoryAmount(totals.totalOut)" :subtitle="formatQuantity(totals.qtyOut, unit)">
          <template #icon><AppIcon icon="lucide:arrow-up-from-line" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Saldo final" help="Cantidad y valor al final de la ventana." :value="formatInventoryAmount(data.closing.value)" :subtitle="formatQuantity(data.closing.quantity, unit)">
          <template #icon><AppIcon icon="lucide:log-out" :size="20" /></template>
        </StatsCard>
      </div>

      <FormSectionCard
        :title="`Kárdex · ${windowLabel}`"
        :subtitle="`${item.costMethodLabel || item.costMethod} · ${item.accountCode} ${item.accountName}`"
        :help-items="KARDEX_HELP"
      >
        <div class="-m-4 sm:-m-6" :class="{ 'opacity-60': isFetching }">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[60rem] text-sm">
              <thead class="text-theme-xs text-gray-500 dark:text-gray-400">
                <tr class="border-b border-gray-100 dark:border-gray-800">
                  <th rowspan="2" class="sticky left-0 z-10 bg-white px-4 py-2 text-left font-medium sm:pl-6 dark:bg-gray-dark">Fecha / concepto</th>
                  <th rowspan="2" class="px-3 py-2 text-left font-medium">Comprobante</th>
                  <th colspan="3" class="border-l border-gray-100 px-3 py-2 text-center font-medium dark:border-gray-800">Entradas</th>
                  <th colspan="3" class="border-l border-gray-100 px-3 py-2 text-center font-medium dark:border-gray-800">Salidas</th>
                  <th colspan="3" class="border-l border-gray-100 px-3 py-2 text-center font-medium dark:border-gray-800">Saldo</th>
                  <th rowspan="2" class="px-2 py-2" />
                </tr>
                <tr class="border-b border-gray-200 dark:border-gray-800">
                  <template v-for="g in 3" :key="g">
                    <th class="border-l border-gray-100 px-3 py-2 text-right font-medium dark:border-gray-800">Cant.</th>
                    <th class="px-3 py-2 text-right font-medium">C. unit.</th>
                    <th class="px-3 py-2 text-right font-medium">Total</th>
                  </template>
                </tr>
              </thead>
              <tbody class="tabular-nums">
                <tr class="border-b border-gray-100 bg-gray-50 font-medium dark:border-gray-800 dark:bg-gray-900">
                  <td class="sticky left-0 z-10 bg-gray-50 px-4 py-2.5 sm:pl-6 dark:bg-gray-900">
                    Saldo inicial
                    <span v-if="data.dateFrom" class="block text-theme-xs font-normal text-gray-500">al {{ formatShortDate(data.dateFrom) }}</span>
                  </td>
                  <td colspan="7" />
                  <td class="border-l border-gray-100 px-3 py-2.5 text-right dark:border-gray-800">{{ formatQuantity(data.opening.quantity, unit, { withUnit: false }) }}</td>
                  <td class="px-3 py-2.5 text-right">{{ formatUnitCost(data.opening.unitCost) }}</td>
                  <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(data.opening.value) }}</td>
                  <td />
                </tr>
                <tr v-if="!lines.length">
                  <td colspan="12" class="px-4 py-8 text-center text-gray-400 dark:text-gray-500">Sin movimientos en la ventana elegida.</td>
                </tr>
                <tr v-for="l in lines" :key="l.id" class="border-b border-gray-100 text-gray-700 dark:border-gray-800 dark:text-gray-300">
                  <td class="sticky left-0 z-10 bg-white px-4 py-2.5 sm:pl-6 dark:bg-gray-dark">
                    {{ formatShortDate(l.movementDate) }}
                    <span class="block text-theme-xs text-gray-500 dark:text-gray-400">{{ l.reasonLabel }}</span>
                  </td>
                  <td class="px-3 py-2.5 text-theme-xs">{{ docText(l) }}</td>
                  <template v-if="zeroIfEmpty(l.qtyIn)">
                    <td class="border-l border-gray-100 px-3 py-2.5 text-right dark:border-gray-800">{{ formatQuantity(l.qtyIn, unit, { withUnit: false }) }}</td>
                    <td class="px-3 py-2.5 text-right">{{ formatUnitCost(l.unitCostIn) }}</td>
                    <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(l.totalIn) }}</td>
                  </template>
                  <td v-else colspan="3" class="border-l border-gray-100 dark:border-gray-800" />
                  <template v-if="zeroIfEmpty(l.qtyOut)">
                    <td class="border-l border-gray-100 px-3 py-2.5 text-right dark:border-gray-800">{{ formatQuantity(l.qtyOut, unit, { withUnit: false }) }}</td>
                    <td class="px-3 py-2.5 text-right">{{ formatUnitCost(l.unitCostOut) }}</td>
                    <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(l.totalOut) }}</td>
                  </template>
                  <td v-else colspan="3" class="border-l border-gray-100 dark:border-gray-800" />
                  <td class="border-l border-gray-100 px-3 py-2.5 text-right dark:border-gray-800">{{ formatQuantity(l.runningQuantity, unit, { withUnit: false }) }}</td>
                  <td class="px-3 py-2.5 text-right">{{ formatUnitCost(l.runningUnitCost) }}</td>
                  <td class="px-3 py-2.5 text-right font-medium">{{ formatInventoryAmount(l.runningValue) }}</td>
                  <td class="px-2 py-2.5 text-right">
                    <IconButton v-if="l.journalEntryId" icon="lucide:book-open" label="Ver asiento" variant="ghost" size="sm" @click="goJournal(l.journalEntryId)" />
                  </td>
                </tr>
                <tr class="bg-gray-100 font-semibold text-gray-900 dark:bg-gray-800 dark:text-white">
                  <td class="sticky left-0 z-10 bg-gray-100 px-4 py-2.5 sm:pl-6 dark:bg-gray-800">
                    Saldo final
                    <span v-if="data.dateTo" class="block text-theme-xs font-normal text-gray-500 dark:text-gray-400">al {{ formatShortDate(data.dateTo) }}</span>
                  </td>
                  <td />
                  <td class="border-l border-gray-200 px-3 py-2.5 text-right dark:border-gray-700">{{ formatQuantity(totals.qtyIn, unit, { withUnit: false }) }}</td>
                  <td />
                  <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(totals.totalIn) }}</td>
                  <td class="border-l border-gray-200 px-3 py-2.5 text-right dark:border-gray-700">{{ formatQuantity(totals.qtyOut, unit, { withUnit: false }) }}</td>
                  <td />
                  <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(totals.totalOut) }}</td>
                  <td class="border-l border-gray-200 px-3 py-2.5 text-right dark:border-gray-700">{{ formatQuantity(data.closing.quantity, unit, { withUnit: false }) }}</td>
                  <td class="px-3 py-2.5 text-right">{{ formatUnitCost(data.closing.unitCost) }}</td>
                  <td class="px-3 py-2.5 text-right">{{ formatInventoryAmount(data.closing.value) }}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </FormSectionCard>
    </template>
  </div>
</template>
