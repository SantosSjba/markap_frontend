<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import ProduccionClienteFormModal from '../../../clientes/presentation/components/ProduccionClienteFormModal.vue'
import { addDaysToIsoDate } from '../../domain/quotation-rules'
import type { OrderHeaderPayload, ProduccionOrderDetail } from '../../domain/sales.types'
import { useProduccionActiveClients } from '../../../../presentation/composables/useProduccionEntityOptions'
/**
 * ProduccionPedidoForm — cabecera del pedido (cliente, moneda y TC, adelanto, fecha compromiso,
 * IGV y notas). Se usa en el alta del pedido directo (modal) y en la pestaña «Resumen».
 * `commercialLocked`: fuera de PENDING solo se editan la fecha compromiso y las notas.
 */

const props = withDefaults(
  defineProps<{
    initial?: ProduccionOrderDetail | null
    defaultClientId?: string | null
    formId: string
    canWrite?: boolean
    /** Todo en solo lectura (pedido entregado o cancelado). */
    readonly?: boolean
    /** Cliente, moneda, TC, adelanto e IGV bloqueados (pedido ya confirmado). */
    commercialLocked?: boolean
    /** `modal`: secciones apiladas y notas sueltas; `inline`: secciones de la pestaña «Resumen». */
    variant?: 'modal' | 'inline'
  }>(),
  { initial: null, defaultClientId: null, canWrite: true, readonly: false, commercialLocked: false, variant: 'inline' },
)

const emit = defineEmits<{ submit: [payload: OrderHeaderPayload] }>()

const { baseCurrency } = useProduccionMoney()
const { options: currencyOptions } = useCurrencyCatalog()
const { data: config } = useProduccionConfigBootstrap()

const { data: clients, isLoading: loadingClients } = useProduccionActiveClients()
const clientOptions = computed(() => {
  const opts = (clients.value ?? []).map((c) => ({ value: c.id, label: c.fullName, description: c.documentNumber }))
  if (props.initial && !opts.some((o) => o.value === props.initial!.clientId)) {
    opts.unshift({ value: props.initial.clientId, label: props.initial.clientName, description: '' })
  }
  return opts
})

// ── Cliente nuevo sin salir del formulario ──
const clientModalOpen = ref(false)
function onClientCreated(client: { id: string }) {
  form.clientId = client.id
}

const form = reactive({
  clientId: '',
  currency: 'PEN' as CurrencyCode,
  exchangeRate: '' as number | '',
  depositPercent: 50 as number | '',
  promisedDeliveryAt: '',
  igvEnabled: true,
  notes: '',
})
const submitted = ref(false)
const snapshot = ref('')
const loadedId = ref<string | null>(null)
const isDirty = computed(() => snapshot.value !== '' && JSON.stringify(form) !== snapshot.value)

function fillValues() {
  const d = props.initial
  const s = config.value?.settings
  if (d) {
    form.clientId = d.clientId
    form.currency = d.currency
    form.exchangeRate = d.exchangeRate ?? ''
    form.depositPercent = d.depositPercent
    form.promisedDeliveryAt = d.promisedDeliveryAt ? d.promisedDeliveryAt.slice(0, 10) : ''
    form.igvEnabled = d.igvEnabled
    form.notes = d.notes ?? ''
    return
  }
  form.clientId = props.defaultClientId ?? ''
  form.currency = s?.defaultQuoteCurrency ?? baseCurrency.value
  form.exchangeRate = ''
  form.depositPercent = s?.defaultDepositPercent ?? 50
  form.promisedDeliveryAt = addDaysToIsoDate(toCalendarDateString(), s?.defaultLeadTimeDays ?? 20)
  form.igvEnabled = true
  form.notes = ''
}
function fill() {
  fillValues()
  loadedId.value = props.initial?.id ?? null
  snapshot.value = JSON.stringify(form)
  submitted.value = false
}
watch(
  () => props.initial,
  (d) => {
    if ((d?.id ?? null) !== loadedId.value || !isDirty.value) fill()
  },
  { immediate: true },
)
watch(
  () => config.value?.settings,
  () => {
    if (!props.initial && !isDirty.value) fill()
  },
)

defineExpose({ isDirty, reset: fill })

const needsRate = computed(() => form.currency !== baseCurrency.value)
const disabled = computed(() => props.readonly || !props.canWrite)
const commercialDisabled = computed(() => disabled.value || props.commercialLocked)

const errors = computed(() => {
  const rate = Number(form.exchangeRate)
  const deposit = Number(form.depositPercent)
  return {
    clientId: form.clientId ? '' : 'Seleccione el cliente',
    exchangeRate:
      needsRate.value && (form.exchangeRate === '' || !Number.isFinite(rate) || rate <= 0)
        ? `Ingrese el tipo de cambio (${baseCurrency.value} por 1 ${form.currency})`
        : '',
    depositPercent: form.depositPercent === '' || deposit < 0 || deposit > 100 ? 'Entre 0 y 100' : '',
  }
})
const err = (k: keyof typeof errors.value) =>
  submitted.value || (k === 'exchangeRate' && form.exchangeRate !== '') ? errors.value[k] : ''

function onSubmit() {
  submitted.value = true
  if (disabled.value || Object.values(errors.value).some(Boolean)) return
  emit('submit', {
    clientId: form.clientId,
    currency: form.currency,
    exchangeRate: needsRate.value ? Number(form.exchangeRate) : null,
    depositPercent: Number(form.depositPercent),
    igvEnabled: form.igvEnabled,
    promisedDeliveryAt: form.promisedDeliveryAt || null,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form :id="formId" :class="variant === 'modal' ? 'space-y-5' : 'space-y-6'" novalidate @submit.prevent="onSubmit">
    <FormSectionCard
      title="Cliente y moneda"
      subtitle="A quién se vende y en qué moneda"
      help="Cliente, moneda, tipo de cambio, adelanto e IGV solo se pueden cambiar mientras el pedido está pendiente. Al confirmarlo quedan fijos."
    >
      <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div class="flex items-end gap-2 md:col-span-4">
          <FormCombobox
            v-model="form.clientId"
            class="min-w-0 flex-1"
            :options="clientOptions"
            :loading="loadingClients"
            label="Cliente"
            placeholder="Buscar por nombre o documento..."
            empty-text="No hay clientes con ese dato"
            required
            :disabled="commercialDisabled"
            :error="err('clientId')"
          />
          <BaseButton
            v-if="!commercialDisabled"
            type="button"
            variant="outline"
            icon="lucide:user-plus"
            class="mb-0.5 shrink-0"
            :class="err('clientId') ? 'mb-6' : ''"
            @click="clientModalOpen = true"
          >
            Nuevo
          </BaseButton>
        </div>
        <FormSelect
          class="md:col-span-2"
          :model-value="form.currency"
          :options="currencyOptions"
          label="Moneda"
          :help="`Moneda en la que se vende y se cobra. Si no es ${baseCurrency}, se pide el tipo de cambio. Cambiarla no convierte los precios de las líneas.`"
          :disabled="commercialDisabled"
          @update:model-value="form.currency = (($event as string) || baseCurrency) as CurrencyCode"
        />
        <FormInput
          v-if="needsRate"
          v-model="form.exchangeRate"
          class="md:col-span-2"
          type="number"
          min="0"
          step="0.0001"
          label="Tipo de cambio"
          :help="`${baseCurrency} que equivalen a 1 ${form.currency}. Sirve para comparar precios con costos. Ej.: 3.75.`"
          required
          :hint="`${baseCurrency} por 1 ${form.currency}`"
          :disabled="commercialDisabled"
          :error="err('exchangeRate')"
        />
      </div>
    </FormSectionCard>

    <FormSectionCard title="Condiciones" subtitle="Adelanto, fecha compromiso e IGV">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormInput
          v-model="form.depositPercent"
          type="number"
          min="0"
          max="100"
          step="1"
          label="Adelanto (%)"
          help="Parte del total que se pide al cliente antes de fabricar. Ej.: 50. Se puede confirmar el pedido sin adelanto, con aviso."
          :disabled="commercialDisabled"
          :error="err('depositPercent')"
        />
        <FormInput
          v-model="form.promisedDeliveryAt"
          type="date"
          label="Fecha compromiso"
          help="Fecha de entrega acordada con el cliente. Si pasa sin entregar, el pedido figura como atrasado. Se puede cambiar mientras esté abierto."
          :disabled="disabled"
        />
        <FormCheckbox
          v-model="form.igvEnabled"
          class="md:col-span-2"
          :label="`Precios más IGV (${initial?.igvPercent ?? config?.settings.igvPercent ?? 18} %)`"
          help="Marcado: el IGV se suma al subtotal de las líneas. Desmárquelo si el cliente no paga IGV."
          :disabled="commercialDisabled"
        />
      </div>
    </FormSectionCard>

    <FormTextarea
      v-if="variant === 'modal'"
      v-model="form.notes"
      label="Notas"
      :rows="2"
      placeholder="Observaciones internas del pedido..."
      :disabled="disabled"
    />
    <FormSectionCard v-else title="Notas" subtitle="Observaciones internas del pedido">
      <FormTextarea v-model="form.notes" :rows="3" placeholder="Observaciones internas..." :disabled="disabled" />
    </FormSectionCard>
  </form>
  <ProduccionClienteFormModal v-model:open="clientModalOpen" @created="onClientCreated" />
</template>
