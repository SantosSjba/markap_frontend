<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '@shared/utils/money'
import { formatDateTime } from '@shared/utils/formatters'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import ProduccionCostBreakdown from '../../../../presentation/components/ProduccionCostBreakdown.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import {
  useCreateCostingSnapshot,
  useProduccionFurnitureCosting,
} from '../../../costos/presentation/composables/useProduccionCosts'
import { formatPercent } from '../../../costos/presentation/labels'
import { useProduccionFurnitureCostingPreview } from '../composables/useProduccionCatalog'
import type { FurnitureCostingQuery } from '../../domain/catalog.types'
/**
 * ProduccionCosteoTab — costeo del mueble: desglose en moneda base, utilidad y precio sugerido
 * en la moneda elegida (con tipo de cambio) e historial de snapshots.
 */

const props = defineProps<{ furnitureId: string; canWrite?: boolean }>()

const fid = computed(() => props.furnitureId)
const { format, baseCurrency } = useProduccionMoney()
const { data: config } = useProduccionConfigBootstrap()

const utility = ref<number | ''>('')
const currency = ref<CurrencyCode>(baseCurrency.value)
const exchangeRate = ref<number | ''>('')

// Valores iniciales cuando llega la configuración (sin pisar lo que el usuario ya cambió)
watch(
  () => config.value?.settings.defaultUtilityPercent,
  (v) => {
    if (utility.value === '') utility.value = v ?? 30
  },
  { immediate: true },
)
if (utility.value === '') utility.value = 30
watch(baseCurrency, (b, prev) => {
  if (currency.value === prev) currency.value = b
})

const currencyOptions = SUPPORTED_CURRENCIES.map((c) => ({ value: c, label: c }))
const needsRate = computed(() => currency.value !== baseCurrency.value)

const rateError = computed(() => {
  if (!needsRate.value) return ''
  const r = Number(exchangeRate.value)
  return exchangeRate.value === '' || !Number.isFinite(r) || r <= 0
    ? `Ingrese el tipo de cambio (${baseCurrency.value} por 1 ${currency.value})`
    : ''
})
const utilityError = computed(() => {
  const u = Number(utility.value)
  return utility.value === '' || !Number.isFinite(u) || u < 0 ? 'Ingrese un % de utilidad válido' : ''
})
const valid = computed(() => !rateError.value && !utilityError.value)

const query = computed<FurnitureCostingQuery>(() => ({
  utility: Number(utility.value),
  currency: currency.value,
  ...(needsRate.value ? { exchangeRate: Number(exchangeRate.value) } : {}),
}))

const { data: costing, isFetching, isError, error } = useProduccionFurnitureCostingPreview(
  fid,
  query,
  valid,
)

const { data: legacy } = useProduccionFurnitureCosting(fid)
const snapshotMut = useCreateCostingSnapshot(fid)
const snapshots = computed(() => legacy.value?.recentSnapshots ?? [])
const unlinked = computed(() => (costing.value?.lines.bom ?? []).filter((l) => !l.linkedToInventory))

const COLUMN_HELP = {
  effectiveQty: 'Cantidad del BOM + % desperdicio. Ej.: 2 planchas con 10 % = 2.2 planchas.',
  unitCost: 'Costo promedio del material en el almacén. En líneas sin vínculo, el costo escrito a mano.',
  subtotal: 'Cant. efectiva × costo unitario.',
}

const th =
  'whitespace-nowrap border-b border-gray-200 px-4 py-2.5 text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400'
const td = 'border-b border-gray-100 px-4 py-2.5 text-sm dark:border-gray-800'
</script>

<template>
  <div class="space-y-4">
    <BaseCard class="block">
      <div class="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
        <FormInput
          v-model="utility"
          type="number"
          min="0"
          step="any"
          label="Utilidad (%)"
          help="Ganancia que se suma al costo. Precio sugerido = costo × (1 + utilidad). Ej.: costo S/ 1,000 con 30 % = S/ 1,300."
          :error="utilityError"
        />
        <FormSelect
          v-model="currency"
          :options="currencyOptions"
          label="Moneda del precio"
          :help="`Moneda en la que quiere ver el precio sugerido. Los costos siempre se calculan en ${baseCurrency}.`"
        />
        <FormInput
          v-model="exchangeRate"
          type="number"
          min="0"
          step="any"
          label="Tipo de cambio"
          :hint="needsRate ? `${baseCurrency} por 1 ${currency}` : undefined"
          :help="`Solo si la moneda del precio no es ${baseCurrency}. Cuántos ${baseCurrency} vale 1 unidad de esa moneda. Ej.: 3.75.`"
          :disabled="!needsRate"
          :placeholder="needsRate ? 'Obligatorio' : 'No aplica'"
          :error="rateError"
        />
      </div>
    </BaseCard>

    <LoadingState v-if="valid && isFetching && !costing" class="py-10" />
    <p v-else-if="isError" class="rounded-xl border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
      {{ getApiErrorMessage(error) }}
    </p>
    <template v-else-if="costing && valid">
      <div class="grid items-start gap-4 lg:grid-cols-3">
        <div class="space-y-3">
          <ProduccionCostBreakdown
            :breakdown="costing.breakdown"
            :utility-percent="costing.utilityPercent"
            :suggested-price="costing.suggestedUnitPrice"
            :currency="costing.currency as CurrencyCode"
            :base-currency="costing.baseCurrency as CurrencyCode"
          />
          <p v-if="costing.currency !== costing.baseCurrency" class="text-theme-xs text-gray-500 dark:text-gray-400">
            Costos en {{ costing.baseCurrency }}; precio sugerido convertido a {{ costing.currency }} con
            tipo de cambio {{ costing.exchangeRate }}.
          </p>
          <div v-if="canWrite" class="flex items-center gap-2">
            <BaseButton
              variant="outline"
              block
              icon="lucide:camera"
              :loading="snapshotMut.isPending.value"
              @click="snapshotMut.mutate(undefined)"
            >
              Guardar snapshot
            </BaseButton>
            <HelpTooltip
              :size="15"
              width="w-72"
              align="end"
              title="Snapshot de costeo"
              text="Guarda una copia del costo de hoy y del margen frente al precio de referencia, para comparar después. No usa la utilidad ni la moneda de arriba."
            />
          </div>
        </div>

        <div class="overflow-x-auto rounded-2xl border border-gray-200 bg-white lg:col-span-2 dark:border-gray-800 dark:bg-white/3">
          <table class="w-full min-w-max border-collapse">
            <thead class="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th :class="[th, 'text-left']">Material</th>
                <th :class="[th, 'text-right']">
                  <span class="inline-flex items-center gap-1">Cant. efectiva <HelpTooltip :text="COLUMN_HELP.effectiveQty" :size="13" width="w-64" /></span>
                </th>
                <th :class="[th, 'text-right']">
                  <span class="inline-flex items-center gap-1">Costo unit. <HelpTooltip :text="COLUMN_HELP.unitCost" :size="13" width="w-64" /></span>
                </th>
                <th :class="[th, 'text-right']">
                  <span class="inline-flex items-center gap-1">Subtotal <HelpTooltip :text="COLUMN_HELP.subtotal" :size="13" width="w-64" align="end" /></span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="l in costing.lines.bom" :key="l.id">
                <td :class="[td, 'text-gray-800 dark:text-white/90']">
                  {{ l.description }}
                  <Badge v-if="!l.linkedToInventory" variant="warning" class="ml-1.5">Sin vínculo a almacén</Badge>
                </td>
                <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ l.effectiveQty }} {{ l.unit }}</td>
                <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(l.unitCost) }}</td>
                <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(l.subtotal) }}</td>
              </tr>
              <tr v-if="!costing.lines.bom.length">
                <td colspan="4" class="px-4 py-10 text-center text-sm text-gray-400">
                  Sin líneas de BOM. Agréguelas en la pestaña BOM.
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="unlinked.length" class="border-t border-gray-100 px-4 py-2 text-theme-xs text-warning-600 dark:border-gray-800 dark:text-warning-500">
            {{ unlinked.length }} línea(s) usan un costo manual: vincúlelas al almacén para que sigan el costo promedio.
          </p>
        </div>
      </div>
    </template>

    <div v-if="snapshots.length" class="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/3">
      <p class="mb-3 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
        Historial de snapshots
        <HelpTooltip
          :size="14"
          width="w-72"
          text="Copias guardadas del costo. Margen = (precio de referencia − costo) ÷ precio de referencia."
        />
      </p>
      <ul class="divide-y divide-gray-100 dark:divide-gray-800">
        <li v-for="sn in snapshots" :key="sn.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span class="text-gray-700 dark:text-gray-300">{{ sn.label || formatDateTime(sn.createdAt) }}</span>
          <span class="tabular-nums text-gray-800 dark:text-white/90">
            {{ format(sn.totalCost, (sn.currency as CurrencyCode | undefined) ?? null) }}
            · margen {{ formatPercent(sn.marginPercent) }}
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>
