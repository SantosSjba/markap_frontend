<script setup lang="ts">
import { computed } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { formatMoney, isForeignCurrency } from '../../domain/currency'
import { taxRateLabel, type DocumentTaxRate, type DocumentTotals } from '../../domain/document-rules'
/**
 * Aside fijo de los formularios de comprobantes: base, IGV (parte), IPM, total y su
 * equivalente en soles, con la tasa vigente a la fecha de emisión (Ley 32387).
 * Slot por defecto: avisos extra (detracción, retención…). Slot `actions`: botones.
 */

const props = withDefaults(
  defineProps<{
    totals: DocumentTotals
    rate: DocumentTaxRate | null
    currency: string
    exchangeRate?: number | null
    taxable?: boolean
    rateLoading?: boolean
    title?: string
    /** Texto de la tasa cuando el comprobante no lleva IGV (exonerado, inafecto, RH…). */
    noTaxLabel?: string
    /** En un modal no queda fijo (el desplazamiento de `top` lo bajaba respecto del formulario). */
    inModal?: boolean
  }>(),
  { exchangeRate: null, taxable: true, rateLoading: false, title: 'Totales', noTaxLabel: 'Sin IGV', inModal: false },
)

const foreign = computed(() => isForeignCurrency(props.currency))
const money = (n: number) => formatMoney(n, props.currency)
const rateText = computed(() => {
  if (!props.taxable) return props.noTaxLabel
  if (props.rateLoading) return 'Consultando tasa…'
  return props.rate ? taxRateLabel(props.rate) : 'Tasa no disponible'
})
const RATE_HELP =
  'Ley 32387: el 18% del comprobante se divide en IGV (cuenta 40111) e Impuesto de Promoción Municipal (IPM, 40112). 2026: 15.5% + 2.5%; 2027: 15% + 3%; 2028: 14.5% + 3.5%; desde 2029: 14% + 4%. Se usa la tasa vigente a la fecha de emisión. En el comprobante electrónico se informa como un solo tributo al 18%.'
</script>

<template>
  <FormSectionCard :title="title" subtitle="Se recalculan mientras escribe" :class="inModal ? undefined : 'xl:sticky xl:top-24'">
    <dl class="space-y-2 text-sm">
      <div class="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 dark:bg-white/3">
        <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
          Tasa
          <HelpTooltip :size="13" width="w-80" title="IGV + IPM" :text="RATE_HELP" />
        </dt>
        <dd class="text-right text-xs font-medium text-gray-700 dark:text-gray-300">{{ rateText }}</dd>
      </div>
      <div class="flex justify-between gap-3">
        <dt class="text-gray-500 dark:text-gray-400">Base imponible</dt>
        <dd class="tabular-nums whitespace-nowrap">{{ money(totals.base) }}</dd>
      </div>
      <template v-if="taxable">
        <div class="flex justify-between gap-3">
          <dt class="text-gray-500 dark:text-gray-400">IGV ({{ rate ? `${rate.igvPercent}%` : '—' }})</dt>
          <dd class="tabular-nums whitespace-nowrap">{{ money(totals.igvPart) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-gray-500 dark:text-gray-400">IPM ({{ rate ? `${rate.ipmPercent}%` : '—' }})</dt>
          <dd class="tabular-nums whitespace-nowrap">{{ money(totals.ipmPart) }}</dd>
        </div>
      </template>
      <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 text-base font-semibold text-gray-800 dark:border-gray-800 dark:text-white/90">
        <dt>Total</dt>
        <dd class="tabular-nums whitespace-nowrap">{{ money(totals.total) }}</dd>
      </div>
      <div v-if="foreign" class="flex justify-between gap-3 text-gray-600 dark:text-gray-400">
        <dt class="flex items-center gap-1">
          Total en soles
          <HelpTooltip :size="13" width="w-64" text="Total × tipo de cambio. Es el importe que se registra en el asiento y en el registro de ventas/compras." />
        </dt>
        <dd class="tabular-nums whitespace-nowrap">
          {{ exchangeRate ? formatMoney(totals.totalPen, 'PEN') : 'Falta el TC' }}
        </dd>
      </div>
    </dl>
    <div v-if="$slots.default" class="mt-4 space-y-2 text-sm">
      <slot />
    </div>
    <div v-if="$slots.actions" class="mt-5 flex flex-col gap-2">
      <slot name="actions" />
    </div>
  </FormSectionCard>
</template>
