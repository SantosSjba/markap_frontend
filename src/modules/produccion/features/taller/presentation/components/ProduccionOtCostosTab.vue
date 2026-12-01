<script setup lang="ts">
import { computed } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { deviationClass, deviationPercent, formatPercentSigned } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderCostSummary, ProduccionWorkOrderDetail } from '../../domain/work-orders.types'
/**
 * Pestaña Costos: estimado congelado (desde el pedido o, en OT de stock, el costeo al crear) vs real
 * (consumos + horas + gastos) con la desviación por rubro, todo en moneda base.
 */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; summary?: ProduccionWorkOrderCostSummary | null }>()
const { format } = useProduccionMoney()

const s = computed(() => props.summary ?? props.workOrder.costSummary)
const estimateLabel = computed(() => (props.workOrder.kind === 'ORDER' ? 'Estimado (pedido)' : 'Estimado (costeo al crear)'))
const rows = computed(() => {
  const keys = [
    { key: 'materials', label: 'Materiales', count: s.value.counts.consumptions, unit: 'consumo(s)' },
    { key: 'labor', label: 'Mano de obra', count: s.value.counts.laborLogs, unit: 'registro(s) de horas' },
    { key: 'extras', label: 'Gastos', count: s.value.counts.expenses, unit: 'gasto(s)' },
  ] as const
  return keys.map((k) => ({
    ...k,
    estimated: s.value.estimated[k.key],
    actual: s.value.actual[k.key],
    deviation: s.value.deviation[k.key],
    percent: deviationPercent(s.value.actual[k.key], s.value.estimated[k.key]),
  }))
})
const materialListEstimate = computed(
  () => Math.round(props.workOrder.materialLines.reduce((acc, l) => acc + l.estTotal, 0) * 100) / 100,
)
const signed = (n: number) => `${n > 0 ? '+' : ''}${format(n)}`

const estimateHelp = computed(() =>
  props.workOrder.kind === 'ORDER'
    ? 'Costo calculado en el pedido de venta y congelado al crear la OT. No cambia aunque luego cambien precios o materiales.'
    : 'Costeo vigente del mueble × cantidad, congelado al crear la OT. No cambia aunque luego cambien precios o materiales.',
)
const COLUMN_HELP = {
  actual: 'Lo gastado de verdad: materiales consumidos del almacén + horas registradas × tarifa + gastos de la OT.',
  deviation: 'Real − estimado. En rojo, se gastó más de lo previsto; en verde, menos.',
  percent: 'Desviación como porcentaje del estimado. Ej.: +10 % = costó 10 % más de lo previsto.',
}

const th = 'whitespace-nowrap px-3 py-2.5 text-theme-xs font-medium uppercase tracking-wide text-gray-500 sm:px-4 dark:text-gray-400'
const td = 'px-3 py-3 text-sm sm:px-4'
/** Montos: una sola línea y cifras alineadas (en móvil la tabla se desplaza en horizontal). */
const num = 'text-right whitespace-nowrap tabular-nums'
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
        <h3 class="text-sm font-semibold text-gray-800 dark:text-white/90">Estimado vs real</h3>
        <p class="text-xs text-gray-500 dark:text-gray-400">Montos en {{ s.baseCurrency }}. Desviación = real − estimado (rojo: más caro de lo previsto).</p>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full">
          <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
            <tr>
              <th :class="[th, 'text-left']">Rubro</th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">{{ estimateLabel }} <HelpTooltip :text="estimateHelp" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Real <HelpTooltip :text="COLUMN_HELP.actual" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Desviación <HelpTooltip :text="COLUMN_HELP.deviation" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">% <HelpTooltip :text="COLUMN_HELP.percent" :size="13" width="w-64" align="end" /></span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="r in rows" :key="r.key">
              <td :class="td">
                <span class="text-gray-800 dark:text-white/90">{{ r.label }}</span>
                <span class="block text-xs whitespace-nowrap text-gray-500">{{ r.count }} {{ r.unit }}</span>
              </td>
              <td :class="[td, num]">{{ format(r.estimated) }}</td>
              <td :class="[td, num]">{{ format(r.actual) }}</td>
              <td :class="[td, num, 'font-medium', deviationClass(r.deviation)]">{{ signed(r.deviation) }}</td>
              <td :class="[td, num, deviationClass(r.deviation)]">{{ formatPercentSigned(r.percent) }}</td>
            </tr>
            <tr class="bg-gray-50 font-semibold dark:bg-white/3">
              <td :class="[td, 'text-gray-800 dark:text-white/90']">Total</td>
              <td :class="[td, num]">{{ format(s.estimated.total) }}</td>
              <td :class="[td, num]">{{ format(s.actual.total) }}</td>
              <td :class="[td, num, deviationClass(s.deviation.total)]">{{ signed(s.deviation.total) }}</td>
              <td :class="[td, num, deviationClass(s.deviation.total)]">{{ formatPercentSigned(s.deviationPercent) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>
    <p class="text-xs text-gray-500 dark:text-gray-400">
      «{{ estimateLabel }}» es el costo congelado al crear la OT. La lista de materiales muestra además su
      «costo est. actual» ({{ format(materialListEstimate) }}), que cambia si se editan sus líneas; no reemplaza al estimado.
    </p>
  </div>
</template>
