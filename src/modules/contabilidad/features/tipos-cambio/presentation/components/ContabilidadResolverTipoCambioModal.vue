<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatContabilidadDate, formatRate } from '../../../../presentation/utils/contabilidad-format'
import { useContabilidadResolveExchangeRate } from '../composables/useContabilidadExchangeRates'
import { CONTABILIDAD_FX_NATURE_LABELS, DEFAULT_CURRENCY_CODE } from '../../domain/exchange-rate.types'
import { TIPOS_CAMBIO_HELP } from '../labels'

/** Consulta el TC que el sistema usará para una fecha y tipo de operación. */
const open = defineModel<boolean>('open', { required: true })
defineProps<{ currencyOptions: { value: string; label: string }[] }>()

const date = ref(toCalendarDateString())
const currencyCode = ref(DEFAULT_CURRENCY_CODE)
const nature = ref('SALE')
const natureOptions = Object.entries(CONTABILIDAD_FX_NATURE_LABELS).map(([value, label]) => ({ value, label }))

const params = computed(() =>
  open.value && date.value ? { currencyCode: currencyCode.value, date: date.value, nature: nature.value } : null,
)
const { data, isFetching, isError, error } = useContabilidadResolveExchangeRate(params)
</script>

<template>
  <BaseModal v-model="open" title="Consultar tipo de cambio aplicable" size="lg">
    <p class="mb-4 text-sm text-gray-500 dark:text-gray-400">{{ TIPOS_CAMBIO_HELP.resolve }}</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <FormInput v-model="date" type="date" label="Fecha" :help="TIPOS_CAMBIO_HELP.rateDate" />
      <FormSelect v-model="currencyCode" label="Moneda" :options="currencyOptions" />
      <FormSelect v-model="nature" label="Operación" :help="TIPOS_CAMBIO_HELP.nature" :options="natureOptions" />
    </div>
    <div class="mt-5">
      <p v-if="isFetching" class="text-sm text-gray-400">Consultando…</p>
      <BaseAlert v-else-if="isError" type="warning" title="Sin tipo de cambio">{{ getApiErrorMessage(error) }}</BaseAlert>
      <div v-else-if="data" class="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <p class="text-theme-xs text-gray-500 dark:text-gray-400">{{ data.sideLabel || (data.side === 'BUY' ? 'Compra' : 'Venta') }}</p>
        <p class="text-2xl font-semibold tabular-nums text-gray-800 dark:text-white/90">S/ {{ formatRate(data.rate) }}</p>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Publicación del {{ formatContabilidadDate(data.rateDate) }} · compra {{ formatRate(data.buyRate) }} / venta {{ formatRate(data.sellRate) }}
        </p>
        <BaseAlert v-if="data.isFallback" class="mt-3" type="info">
          No hay publicación el {{ formatContabilidadDate(data.requestedDate) }}: se usa la última anterior.
        </BaseAlert>
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end"><BaseButton variant="outline" @click="open = false">Cerrar</BaseButton></div>
    </template>
  </BaseModal>
</template>
