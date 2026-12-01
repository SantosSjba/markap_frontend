<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import ReportSectionHeader from '@shared/presentation/components/reports/ReportSectionHeader.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import type { ProduccionInventoryReport, ProduccionReportRange } from '../../domain/reportes.types'
import { useProduccionReport } from '../composables/useProduccionReportes'
import { reportFileName } from '../utils/produccion-report'
/**
 * Almacén: inventario valorizado (stock × costo promedio, moneda base), materiales bajo
 * mínimo y consumo del periodo con su rotación aproximada.
 */
const props = defineProps<{ range: ProduccionReportRange; periodLabel: string }>()
const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()

const query = useProduccionReport('inventory', computed(() => props.range))
const data = computed<ProduccionInventoryReport | undefined>(() => query.data.value)

const qty = (n: number, unit?: string) =>
  `${new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 }).format(n)}${unit ? ` ${unit}` : ''}`

const categories = computed(() => data.value?.valuation.byCategory ?? [])
const maxCategory = computed(() => Math.max(1, ...categories.value.map((c) => c.value)))

const view = ref<'consumo' | 'minimo'>('consumo')
const viewTabs = computed(() => [
  { id: 'consumo' as const, label: 'Consumo', icon: 'lucide:package-minus' },
  { id: 'minimo' as const, label: `Bajo mínimo${data.value?.belowMin.count ? ` (${data.value.belowMin.count})` : ''}`, icon: 'lucide:triangle-alert' },
])

type ConsumptionRow = ProduccionInventoryReport['consumption']['items'][number]
type BelowMinRow = ProduccionInventoryReport['belowMin']['items'][number]
const consumptionColumns = [
  { key: 'name', label: 'Material', sortable: true, sortAccessor: (r: unknown) => (r as ConsumptionRow).name },
  { key: 'quantity', label: 'Consumido', help: 'Cantidad que salió hacia las OT en el periodo.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ConsumptionRow).quantity },
  { key: 'cost', label: 'Costo', help: 'Costo de lo consumido, en moneda base.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ConsumptionRow).cost },
  { key: 'avgStock', label: 'Stock promedio', help: 'Aproximado: stock de hoy + la mitad de lo consumido.', align: 'right' as const },
  { key: 'rotation', label: 'Rotación', help: 'Consumido ÷ stock promedio. Más alto = el material se usa más rápido. No toma en cuenta las compras.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as ConsumptionRow).rotation ?? -1 },
]
const belowMinColumns = [
  { key: 'name', label: 'Material', sortable: true, sortAccessor: (r: unknown) => (r as BelowMinRow).name },
  { key: 'stock', label: 'Stock', align: 'right' as const },
  { key: 'min', label: 'Mínimo', align: 'right' as const },
  { key: 'shortage', label: 'Faltante', help: 'Mínimo − stock: lo que falta para llegar al mínimo.', align: 'right' as const, sortable: true, sortType: 'basic' as const, sortAccessor: (r: unknown) => (r as BelowMinRow).shortageQty },
  { key: 'cost', label: 'Reponer (aprox.)', help: 'Faltante × costo promedio, en moneda base.', align: 'right' as const },
]
function goKardex(materialId: string) {
  void router.push({ name: 'produccion-almacen-movimientos', query: { materialId } })
}

const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const d = data.value
  if (!d) return
  const base = baseCurrency.value
  await exportToExcel({
    fileName: reportFileName('almacen', props.periodLabel),
    sheetName: 'Valorizado',
    columns: [
      { header: 'Categoría', key: 'category', width: 24 },
      { header: 'Materiales', key: 'count', width: 11 },
      { header: `Valor (${base})`, key: 'value', width: 16 },
    ],
    rows: d.valuation.byCategory.map((c) => ({ category: c.category, count: c.itemCount, value: c.value })),
    additionalSheets: [
      {
        sheetName: 'Consumo',
        columns: [
          { header: 'Código', key: 'code', width: 14 },
          { header: 'Material', key: 'name', width: 30 },
          { header: 'Unidad', key: 'unit', width: 9 },
          { header: 'Consumido', key: 'quantity', width: 12 },
          { header: `Costo (${base})`, key: 'cost', width: 14 },
          { header: 'Stock promedio', key: 'avg', width: 14 },
          { header: 'Rotación', key: 'rotation', width: 10 },
        ],
        rows: d.consumption.items.map((m) => ({
          code: m.code,
          name: m.name,
          unit: m.unit,
          quantity: m.quantity,
          cost: m.cost,
          avg: m.avgStockQty,
          rotation: m.rotation ?? '',
        })),
      },
      {
        sheetName: 'Bajo mínimo',
        columns: [
          { header: 'Código', key: 'code', width: 14 },
          { header: 'Material', key: 'name', width: 30 },
          { header: 'Categoría', key: 'category', width: 18 },
          { header: 'Unidad', key: 'unit', width: 9 },
          { header: 'Stock', key: 'stock', width: 10 },
          { header: 'Mínimo', key: 'min', width: 10 },
          { header: 'Faltante', key: 'shortage', width: 10 },
          { header: `Costo promedio (${base})`, key: 'avg', width: 18 },
        ],
        rows: d.belowMin.items.map((m) => ({
          code: m.code,
          name: m.name,
          category: m.category,
          unit: m.unit,
          stock: m.currentStock,
          min: m.minStockQty,
          shortage: m.shortageQty,
          avg: m.avgUnitCost,
        })),
      },
    ],
  })
}
</script>

<template>
  <div class="space-y-5">
    <ReportSectionHeader
      title="Almacén"
      :subtitle="`Valorizado a hoy y consumo del periodo, en ${baseCurrency} · ${periodLabel}`"
      icon="lucide:warehouse"
      :exporting="isExporting"
      @export="exportExcel"
    >
      <template #actions>
        <BaseTabs v-model="view" :tabs="viewTabs" variant="segmented" />
      </template>
    </ReportSectionHeader>

    <p v-if="query.isError.value" class="text-sm text-error-500">{{ getApiErrorMessage(query.error.value) }}</p>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Inventario valorizado" help="Stock de hoy × costo promedio de cada material, en moneda base." :value="format(data?.valuation.totalValue ?? 0)" subtitle="a costo promedio" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:warehouse" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Materiales con stock"
        help="Materiales con stock mayor a cero hoy."
        :value="String(data?.valuation.materialsWithStock ?? 0)"
        :subtitle="`de ${data?.valuation.materialsCount ?? 0} activos`"
        :loading="query.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:boxes" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Bajo mínimo" help="Materiales cuyo stock está por debajo del mínimo definido en su ficha." :value="String(data?.belowMin.count ?? 0)" subtitle="por reponer" :loading="query.isPending.value">
        <template #icon><AppIcon icon="lucide:triangle-alert" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Consumo del periodo"
        help="Costo del material que salió hacia las OT en el periodo."
        :value="format(data?.consumption.totalCost ?? 0)"
        :subtitle="`${data?.consumption.materialsCount ?? 0} materiales`"
        :loading="query.isPending.value"
      >
        <template #icon><AppIcon icon="lucide:package-minus" :size="20" /></template>
      </StatsCard>
    </div>

    <div class="grid gap-5 xl:grid-cols-3">
      <FormSectionCard title="Valor por categoría" :subtitle="`Stock a costo promedio (${baseCurrency})`" dense>
        <div v-if="query.isPending.value" class="h-40 animate-pulse rounded-lg bg-gray-100 dark:bg-gray-800" />
        <div v-else-if="categories.length" class="space-y-3">
          <div v-for="c in categories" :key="c.category">
            <div class="mb-1 flex justify-between gap-2 text-sm">
              <span class="truncate text-gray-700 dark:text-gray-300">{{ c.category }} <span class="text-xs text-gray-400">({{ c.itemCount }})</span></span>
              <span class="tabular-nums text-gray-800 dark:text-white/90">{{ format(c.value) }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800">
              <div class="h-full rounded-full bg-brand-500" :style="{ width: `${(c.value / maxCategory) * 100}%` }" />
            </div>
          </div>
        </div>
        <p v-else class="py-6 text-center text-sm text-gray-400 dark:text-gray-500">Sin stock valorizado.</p>
      </FormSectionCard>

      <div class="xl:col-span-2 overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
        <DataTable
          v-if="view === 'consumo'"
          :columns="consumptionColumns"
          :data="data?.consumption.items ?? []"
          row-key="materialId"
          :loading="query.isFetching.value"
          empty-text="Sin consumo a OT en el periodo."
        >
          <template #row="{ row }">
            <td class="py-3 px-4 text-sm">
              <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goKardex((row as ConsumptionRow).materialId)">
                {{ (row as ConsumptionRow).name }}
              </button>
              <span class="block font-mono text-xs text-gray-500 dark:text-gray-400">{{ (row as ConsumptionRow).code }}</span>
            </td>
            <td class="py-3 px-4 text-sm text-right tabular-nums whitespace-nowrap">{{ qty((row as ConsumptionRow).quantity, (row as ConsumptionRow).unit) }}</td>
            <td class="py-3 px-4 text-sm text-right font-semibold tabular-nums">{{ format((row as ConsumptionRow).cost) }}</td>
            <td class="py-3 px-4 text-sm text-right tabular-nums whitespace-nowrap text-gray-500 dark:text-gray-400">{{ qty((row as ConsumptionRow).avgStockQty) }}</td>
            <td class="py-3 px-4 text-sm text-right tabular-nums">{{ (row as ConsumptionRow).rotation == null ? '—' : `${qty((row as ConsumptionRow).rotation!)}×` }}</td>
          </template>
        </DataTable>
        <DataTable
          v-else
          :columns="belowMinColumns"
          :data="data?.belowMin.items ?? []"
          :loading="query.isFetching.value"
          empty-text="Ningún material está bajo su mínimo."
        >
          <template #row="{ row }">
            <td class="py-3 px-4 text-sm">
              <button type="button" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400" @click="goKardex((row as BelowMinRow).id)">
                {{ (row as BelowMinRow).name }}
              </button>
              <span class="block text-xs text-gray-500 dark:text-gray-400"><span class="font-mono">{{ (row as BelowMinRow).code }}</span> · {{ (row as BelowMinRow).category }}</span>
            </td>
            <td class="py-3 px-4 text-sm text-right tabular-nums whitespace-nowrap">{{ qty((row as BelowMinRow).currentStock, (row as BelowMinRow).unit) }}</td>
            <td class="py-3 px-4 text-sm text-right tabular-nums whitespace-nowrap text-gray-500 dark:text-gray-400">{{ qty((row as BelowMinRow).minStockQty, (row as BelowMinRow).unit) }}</td>
            <td class="py-3 px-4 text-sm text-right font-semibold tabular-nums whitespace-nowrap text-error-600 dark:text-error-500">{{ qty((row as BelowMinRow).shortageQty, (row as BelowMinRow).unit) }}</td>
            <td class="py-3 px-4 text-sm text-right tabular-nums">{{ format((row as BelowMinRow).shortageQty * (row as BelowMinRow).avgUnitCost) }}</td>
          </template>
        </DataTable>
      </div>
    </div>
  </div>
</template>
