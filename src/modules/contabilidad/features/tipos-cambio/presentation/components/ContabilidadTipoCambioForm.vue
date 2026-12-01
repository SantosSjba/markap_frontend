<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { ContabilidadExchangeRateDTO, UpsertExchangeRateBody } from '../../domain/exchange-rate.types'
import { CONTABILIDAD_FX_SOURCE_LABELS, DEFAULT_CURRENCY_CODE } from '../../domain/exchange-rate.types'
import { TIPOS_CAMBIO_HELP } from '../labels'

/** ContabilidadTipoCambioForm — registrar o corregir el TC de una fecha (3 decimales; compra ≤ venta). */
const props = withDefaults(
  defineProps<{
    rate?: ContabilidadExchangeRateDTO | null
    currencyOptions: { value: string; label: string }[]
    defaultCurrency?: string
    formId: string
    variant?: 'page' | 'modal'
    canWrite?: boolean
    submitting?: boolean
  }>(),
  { rate: null, defaultCurrency: DEFAULT_CURRENCY_CODE, variant: 'modal', canWrite: true, submitting: false },
)
const emit = defineEmits<{ submit: [body: UpsertExchangeRateBody]; cancel: [] }>()

const isModal = computed(() => props.variant === 'modal')
const form = reactive({ rateDate: '', currencyCode: '', buyRate: '' as string | number, sellRate: '' as string | number, source: 'SBS' })
const errors = reactive<{ rateDate?: string; buyRate?: string; sellRate?: string }>({})

watch(
  () => props.rate,
  (r) =>
    Object.assign(form, {
      rateDate: r?.rateDate?.slice(0, 10) ?? toCalendarDateString(),
      currencyCode: r?.currencyCode ?? props.defaultCurrency,
      buyRate: r ? Number(r.buyRate).toFixed(3) : '',
      sellRate: r ? Number(r.sellRate).toFixed(3) : '',
      source: r?.source && CONTABILIDAD_FX_SOURCE_LABELS[r.source] ? r.source : 'SBS',
    }),
  { immediate: true },
)

const sourceOptions = Object.entries(CONTABILIDAD_FX_SOURCE_LABELS).map(([value, label]) => ({ value, label }))

function parseRate(v: string | number): number {
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : NaN
}

function onSubmit() {
  const buy = parseRate(form.buyRate)
  const sell = parseRate(form.sellRate)
  errors.rateDate = form.rateDate ? undefined : 'Indique la fecha.'
  errors.buyRate = Number.isNaN(buy) ? 'Ingrese un tipo de cambio mayor que cero.' : undefined
  errors.sellRate = Number.isNaN(sell)
    ? 'Ingrese un tipo de cambio mayor que cero.'
    : !Number.isNaN(buy) && buy > sell
      ? 'El TC compra no puede ser mayor que el TC venta.'
      : undefined
  if (errors.rateDate || errors.buyRate || errors.sellRate) return
  emit('submit', { rateDate: form.rateDate, currencyCode: form.currencyCode, buyRate: buy, sellRate: sell, source: form.source })
}
</script>

<template>
  <form :id="formId" :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'" novalidate @submit.prevent="onSubmit">
    <div :class="isModal ? 'space-y-5' : 'space-y-6 xl:col-span-2'">
      <FormSectionCard title="Publicación" subtitle="Fecha y moneda">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.rateDate" type="date" label="Fecha" :help="TIPOS_CAMBIO_HELP.rateDate" :disabled="!canWrite || Boolean(rate)" :error="errors.rateDate" required />
          <FormSelect v-model="form.currencyCode" label="Moneda" :help="TIPOS_CAMBIO_HELP.currency" :options="currencyOptions" :disabled="!canWrite || Boolean(rate)" required />
          <FormSelect v-model="form.source" label="Fuente" :help="TIPOS_CAMBIO_HELP.source" :options="sourceOptions" :disabled="!canWrite" />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Tipo de cambio" subtitle="Valor en soles, con 3 decimales">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput v-model="form.buyRate" label="Compra (S/)" :help="TIPOS_CAMBIO_HELP.buyRate" inputmode="decimal" placeholder="3.745" :disabled="!canWrite" :error="errors.buyRate" required />
          <FormInput v-model="form.sellRate" label="Venta (S/)" :help="TIPOS_CAMBIO_HELP.sellRate" inputmode="decimal" placeholder="3.752" :disabled="!canWrite" :error="errors.sellRate" required />
        </div>
      </FormSectionCard>
    </div>
    <aside v-if="!isModal" class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 xl:sticky xl:top-24 dark:border-gray-800 dark:bg-white/3">
      <BaseButton v-if="canWrite" type="submit" variant="primary" icon="lucide:save" block :loading="submitting">Guardar</BaseButton>
      <BaseButton variant="outline" type="button" block @click="emit('cancel')">Cancelar</BaseButton>
    </aside>
  </form>
</template>
