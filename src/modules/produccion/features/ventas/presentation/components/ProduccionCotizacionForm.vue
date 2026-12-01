<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import ProduccionClienteFormModal from '../../../clientes/presentation/components/ProduccionClienteFormModal.vue'
import { addDaysToIsoDate } from '../../domain/quotation-rules'
import type { ProduccionQuotationDetail, QuotationHeaderPayload } from '../../domain/sales.types'
import { useProduccionActiveClients } from '../../../../presentation/composables/useProduccionEntityOptions'
/**
 * ProduccionCotizacionForm — cabecera de la cotización (cliente, moneda y TC, vigencia, plazo,
 * adelanto, IGV, condiciones y notas). Se usa en el modal de alta y en la pestaña «Resumen».
 * Las líneas y el descuento global se editan en la pestaña «Líneas».
 */

const props = withDefaults(
  defineProps<{
    initial?: ProduccionQuotationDetail | null
    /** Cliente preseleccionado en el alta (`?clientId=`). */
    defaultClientId?: string | null
    formId: string
    submitLabel?: string
    submitting?: boolean
    canWrite?: boolean
    /** Solo lectura (cotización fuera de borrador). */
    readonly?: boolean
    /**
     * Solo se usa en modal (alta) e `inline` (pestaña «Resumen»): en ambos el contenedor pone el
     * botón de guardar con `form="<formId>"`; `submitLabel`/`submitting` quedan para ese botón.
     */
    variant?: 'modal' | 'inline'
  }>(),
  {
    initial: null,
    defaultClientId: null,
    submitLabel: 'Guardar',
    submitting: false,
    canWrite: true,
    readonly: false,
    variant: 'inline',
  },
)

const emit = defineEmits<{
  submit: [payload: QuotationHeaderPayload]
  cancel: []
}>()

const { baseCurrency } = useProduccionMoney()
const { options: currencyOptions } = useCurrencyCatalog()
const { data: config } = useProduccionConfigBootstrap()

const { data: clients, isLoading: loadingClients } = useProduccionActiveClients()
const clientOptions = computed(() => {
  const opts = (clients.value ?? []).map((c) => ({
    value: c.id,
    label: c.fullName,
    description: c.documentNumber,
  }))
  // Un cliente inactivo ya asignado sigue visible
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
  validUntil: '',
  leadTimeDays: 20 as number | '',
  depositPercent: 50 as number | '',
  igvEnabled: true,
  deliveryTerms: '',
  notes: '',
})
const touched = reactive({ submitted: false })
// Instantánea del último llenado: con cambios sin guardar no se pisa el formulario al refrescar
const snapshot = ref('')
const loadedId = ref<string | null>(null)
const isDirty = computed(() => snapshot.value !== '' && JSON.stringify(form) !== snapshot.value)

function fill() {
  fillValues()
  loadedId.value = props.initial?.id ?? null
  snapshot.value = JSON.stringify(form)
  touched.submitted = false
}

function fillValues() {
  const d = props.initial
  const s = config.value?.settings
  if (d) {
    form.clientId = d.clientId
    form.currency = d.currency
    form.exchangeRate = d.exchangeRate ?? ''
    form.validUntil = d.validUntil ? d.validUntil.slice(0, 10) : ''
    form.leadTimeDays = d.leadTimeDays
    form.depositPercent = d.depositPercent
    form.igvEnabled = d.igvEnabled
    form.deliveryTerms = d.deliveryTerms ?? ''
    form.notes = d.notes ?? ''
    return
  }
  form.clientId = props.defaultClientId ?? ''
  form.currency = s?.defaultQuoteCurrency ?? baseCurrency.value
  form.exchangeRate = ''
  form.validUntil = addDaysToIsoDate(toCalendarDateString(), s?.quotationValidDays ?? 15)
  form.leadTimeDays = s?.defaultLeadTimeDays ?? 20
  form.depositPercent = s?.defaultDepositPercent ?? 50
  form.igvEnabled = true
  form.deliveryTerms = ''
  form.notes = ''
}
watch(
  () => props.initial,
  (d) => {
    if ((d?.id ?? null) !== loadedId.value || !isDirty.value) fill()
  },
  { immediate: true },
)
// Los valores por defecto llegan con la configuración: se aplican solo en el alta y sin cambios
watch(
  () => config.value?.settings,
  () => {
    if (!props.initial && !isDirty.value) fill()
  },
)

/** El contenedor llama a esto después de guardar para tomar lo guardado como base. */
defineExpose({ isDirty, reset: fill })

const needsRate = computed(() => form.currency !== baseCurrency.value)
const disabled = computed(() => props.readonly || !props.canWrite)

const errors = computed(() => {
  const rate = Number(form.exchangeRate)
  const deposit = Number(form.depositPercent)
  const lead = Number(form.leadTimeDays)
  return {
    clientId: form.clientId ? '' : 'Seleccione el cliente',
    exchangeRate:
      needsRate.value && (form.exchangeRate === '' || !Number.isFinite(rate) || rate <= 0)
        ? `Ingrese el tipo de cambio (${baseCurrency.value} por 1 ${form.currency})`
        : '',
    validUntil: form.validUntil ? '' : 'Ingrese la vigencia',
    leadTimeDays:
      form.leadTimeDays === '' || !Number.isInteger(lead) || lead < 0 ? 'Ingrese días enteros' : '',
    depositPercent:
      form.depositPercent === '' || deposit < 0 || deposit > 100 ? 'Entre 0 y 100' : '',
  }
})
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
// El TC se valida en vivo (error en línea); el resto al enviar
const err = (k: keyof typeof errors.value) =>
  touched.submitted || (k === 'exchangeRate' && form.exchangeRate !== '') ? errors.value[k] : ''

function onSubmit() {
  touched.submitted = true
  if (hasErrors.value || disabled.value) return
  emit('submit', {
    clientId: form.clientId,
    currency: form.currency,
    exchangeRate: needsRate.value ? Number(form.exchangeRate) : null,
    validUntil: form.validUntil,
    leadTimeDays: Number(form.leadTimeDays),
    depositPercent: Number(form.depositPercent),
    igvEnabled: form.igvEnabled,
    deliveryTerms: form.deliveryTerms.trim() || null,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form :id="formId" :class="variant === 'modal' ? 'space-y-5' : 'space-y-6'" novalidate @submit.prevent="onSubmit">
    <FormSectionCard title="Cliente y moneda" subtitle="A quién se cotiza y en qué moneda">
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
            :disabled="disabled"
            :error="err('clientId')"
          />
          <BaseButton
            v-if="!disabled"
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
          :help="`Moneda en la que se cotiza y se cobrará. Si no es ${baseCurrency}, se pide el tipo de cambio.`"
          :disabled="disabled"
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
          :help="`${baseCurrency} que equivalen a 1 ${form.currency} hoy. Sirve para calcular costos y margen. Ej.: 3.75.`"
          required
          :hint="`${baseCurrency} por 1 ${form.currency}`"
          :disabled="disabled"
          :error="err('exchangeRate')"
        />
      </div>
    </FormSectionCard>

    <FormSectionCard title="Condiciones" subtitle="Vigencia, plazo de entrega, adelanto e IGV">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <FormInput
          v-model="form.validUntil"
          type="date"
          label="Vigente hasta"
          help="Último día en que el cliente puede aceptar estos precios. Pasada la fecha, la cotización enviada figura como vencida."
          required
          :disabled="disabled"
          :error="err('validUntil')"
        />
        <FormInput
          v-model="form.leadTimeDays"
          type="number"
          min="0"
          step="1"
          label="Plazo de entrega (días)"
          help="Días para fabricar y entregar, contados desde que se confirma el pedido. Sale impreso en la cotización."
          :disabled="disabled"
          :error="err('leadTimeDays')"
        />
        <FormInput
          v-model="form.depositPercent"
          type="number"
          min="0"
          max="100"
          step="1"
          label="Adelanto (%)"
          help="Parte del total que el cliente paga al confirmar; el resto es saldo contra entrega. Ej.: 50. Con 0 no se pide adelanto."
          :disabled="disabled"
          :error="err('depositPercent')"
        />
        <FormCheckbox
          v-model="form.igvEnabled"
          class="md:col-span-3"
          :label="`Precios más IGV (${config?.settings.igvPercent ?? 18} %)`"
          help="Marcado: el IGV se suma al subtotal y se muestra aparte en la cotización. Desmárquelo si el cliente no paga IGV."
          :disabled="disabled"
        />
        <FormTextarea
          v-model="form.deliveryTerms"
          class="md:col-span-3"
          label="Condiciones de entrega y pago"
          help="Texto libre que sale impreso en la cotización junto a la vigencia, el plazo y la forma de pago."
          :rows="2"
          placeholder="Ej. Entrega e instalación en Lima Metropolitana"
          :disabled="disabled"
        />
      </div>
    </FormSectionCard>

    <FormTextarea
      v-if="variant === 'modal'"
      v-model="form.notes"
      label="Notas"
      help="Se imprimen al pie de la cotización que recibe el cliente."
      :rows="2"
      placeholder="Observaciones de la cotización..."
      :disabled="disabled"
    />
    <FormSectionCard
      v-else
      title="Notas"
      subtitle="Observaciones de la cotización"
      help="Se imprimen al pie de la cotización que recibe el cliente."
    >
      <FormTextarea v-model="form.notes" :rows="3" placeholder="Observaciones..." :disabled="disabled" />
    </FormSectionCard>

  </form>
  <ProduccionClienteFormModal v-model:open="clientModalOpen" @created="onClientCreated" />
</template>
