<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import {
  computeWithholdingAmount,
  exceedsWithholdingThreshold,
  invoiceSourceFor,
  toAmount,
} from '../../domain/taxes.rules'
import {
  DEFAULT_RETENTION_RATES,
  PERCEPTION_RATE_OPTIONS,
  WITHHOLDING_THRESHOLD_PEN,
  type WithholdingDirection,
  type WithholdingSubmitPayload,
  type WithholdingKind,
} from '../../domain/taxes.types'
import { BN_DEPOSIT_HELP, RETENTION_TYPE_LABELS, WITHHOLDING_KIND_META } from '../labels'
import { fmtDate, fmtPen } from '../format'
import {
  useContabilidadDetraccionRates,
  useContabilidadInvoicesForLink,
} from '../composables/useContabilidadTaxes'

/**
 * ContabilidadWithholdingForm — alta de detracción, retención o percepción.
 * Siempre se vincula a un comprobante (venta o compra según la dirección): el RUC y la razón
 * social salen del comprobante. La tasa SPOT se toma de la tabla vigente a la fecha.
 */
const props = withDefaults(
  defineProps<{
    kind: WithholdingKind
    formId: string
    periodId: string
    /** AAAA-MM-DD sugerida (dentro del periodo activo). */
    defaultDate: string
    defaultDirection?: WithholdingDirection
    canWrite?: boolean
  }>(),
  { defaultDirection: 'PRACTICED', canWrite: true },
)
const emit = defineEmits<{ submit: [payload: WithholdingSubmitPayload] }>()

const meta = computed(() => WITHHOLDING_KIND_META[props.kind])

const form = reactive({
  direction: props.defaultDirection as WithholdingDirection,
  invoiceId: '',
  date: props.defaultDate,
  rateId: '',
  retentionType: 'IGV',
  perceptionRate: '2',
  certificateNumber: '',
  base: '',
  ratePercent: '',
  amount: '',
})
const touched = reactive({ submitted: false, amountEdited: false })

const source = computed(() => invoiceSourceFor(props.kind, form.direction))
const periodIdRef = computed(() => props.periodId)
const { data: invoices, isLoading: loadingInvoices } = useContabilidadInvoicesForLink(
  source,
  periodIdRef,
  computed(() => true),
)
const invoiceOptions = computed(() =>
  (invoices.value ?? [])
    .filter((i) => i.status !== 'CANCELLED')
    .map((i) => ({
      value: i.id,
      label: `${i.fullNumber} — ${i.counterpartyName}`,
      description: `${fmtDate(i.issueDate)} · Total ${fmtPen(i.totalAmount)} · RUC ${i.counterpartyRuc}`,
    })),
)
const selectedInvoice = computed(() => (invoices.value ?? []).find((i) => i.id === form.invoiceId) ?? null)
const invoiceLabel = computed(() => (source.value === 'SALES' ? 'Comprobante de venta' : 'Factura de compra'))

const rateDate = computed(() => (props.kind === 'DETRACCION' && form.date ? form.date : undefined))
const { data: ratesData, isLoading: loadingRates } = useContabilidadDetraccionRates(rateDate)
const rates = computed(() => (ratesData.value?.rates ?? []).filter((r) => r.isActive))
const threshold = computed(() => ratesData.value?.thresholdPen ?? WITHHOLDING_THRESHOLD_PEN)
const rateOptions = computed(() =>
  rates.value.map((r) => ({ value: r.id, label: `${r.sunatCode} — ${r.description} (${Number(r.ratePercent)}%)` })),
)
const selectedRate = computed(() => rates.value.find((r) => r.id === form.rateId) ?? null)
const rateHint = computed(() => {
  const r = selectedRate.value
  if (!r) return rates.value.length ? '' : 'No hay tasas vigentes a la fecha de la operación.'
  const from = r.validFrom ? `vigente desde ${fmtDate(r.validFrom)}` : 'vigente'
  const to = r.validTo ? ` hasta ${fmtDate(r.validTo)}` : ''
  const annex = r.annex ? ` · ${r.annex.replace('ANEXO_', 'Anexo ')}` : ''
  return `${from}${to}${annex}`
})

const retentionTypeOptions = Object.entries(RETENTION_TYPE_LABELS).map(([value, label]) => ({ value, label }))
const perceptionRateOptions = PERCEPTION_RATE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))

// Base sugerida: total con IGV (detracción, retención IGV, percepción); renta 4ta sobre el honorario.
watch(selectedInvoice, (inv) => {
  if (!inv) return
  const useBase = props.kind === 'RETENCION' && form.retentionType === 'RENTA'
  form.base = useBase ? inv.taxableBase : inv.totalAmount
  if (inv.issueDate && !form.date) form.date = inv.issueDate.slice(0, 10)
})
watch(
  () => form.retentionType,
  (type) => {
    if (props.kind !== 'RETENCION') return
    form.ratePercent = String(type === 'RENTA' ? DEFAULT_RETENTION_RATES.RENTA : DEFAULT_RETENTION_RATES.IGV)
    const inv = selectedInvoice.value
    if (inv) form.base = type === 'RENTA' ? inv.taxableBase : inv.totalAmount
  },
  { immediate: true },
)
watch(
  () => form.perceptionRate,
  (rate) => {
    if (props.kind === 'PERCEPCION') form.ratePercent = rate
  },
  { immediate: true },
)
watch(selectedRate, (r) => {
  if (r) form.ratePercent = String(Number(r.ratePercent))
})
watch(source, () => {
  form.invoiceId = ''
})
// El importe se recalcula salvo que el usuario lo haya escrito.
watch(
  () => [form.base, form.ratePercent] as const,
  ([base, rate]) => {
    if (touched.amountEdited) return
    const n = computeWithholdingAmount(base, rate)
    form.amount = n > 0 ? n.toFixed(2) : ''
  },
)
function onAmountInput(value: string | number | null | undefined) {
  form.amount = value === null || value === undefined ? '' : String(value)
  touched.amountEdited = form.amount !== ''
}

const belowThreshold = computed(() => {
  if (!selectedInvoice.value) return false
  if (props.kind === 'PERCEPCION') return false
  if (props.kind === 'RETENCION' && form.retentionType === 'RENTA') return false
  return !exceedsWithholdingThreshold(selectedInvoice.value.totalAmount, threshold.value)
})

const errors = computed(() => ({
  invoiceId: form.invoiceId ? '' : `Seleccione el ${invoiceLabel.value.toLowerCase()}`,
  date: form.date ? '' : 'Ingrese la fecha',
  certificateNumber:
    props.kind !== 'DETRACCION' || form.certificateNumber.trim() ? '' : 'Ingrese el número de constancia',
  rateId: props.kind !== 'DETRACCION' || form.rateId ? '' : 'Seleccione el bien o servicio',
  base: toAmount(form.base) > 0 ? '' : 'Ingrese una base mayor a cero',
  amount: toAmount(form.amount) > 0 ? '' : 'El importe debe ser mayor a cero',
}))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

function onSubmit() {
  touched.submitted = true
  if (Object.values(errors.value).some(Boolean) || !props.canWrite) return
  const isSales = source.value === 'SALES'
  const link = {
    salesInvoiceId: isSales ? form.invoiceId : null,
    purchaseInvoiceId: isSales ? null : form.invoiceId,
  }
  if (props.kind === 'DETRACCION') {
    emit('submit', {
      kind: 'DETRACCION',
      body: {
        periodId: props.periodId,
        direction: form.direction,
        ...link,
        rateId: form.rateId || null,
        certificateNumber: form.certificateNumber.trim(),
        operationDate: form.date,
        baseAmount: toAmount(form.base),
        ratePercent: toAmount(form.ratePercent),
        amount: toAmount(form.amount),
      },
    })
  } else if (props.kind === 'RETENCION') {
    emit('submit', {
      kind: 'RETENCION',
      body: {
        periodId: props.periodId,
        retentionType: form.retentionType,
        direction: form.direction,
        ...link,
        issueDate: form.date,
        taxableBase: toAmount(form.base),
        ratePercent: toAmount(form.ratePercent),
        amount: toAmount(form.amount),
      },
    })
  } else {
    emit('submit', {
      kind: 'PERCEPCION',
      body: {
        periodId: props.periodId,
        perceptionType: 'IGV',
        direction: form.direction,
        ...link,
        issueDate: form.date,
        taxableBase: toAmount(form.base),
        ratePercent: toAmount(form.ratePercent),
        amount: toAmount(form.amount),
      },
    })
  }
}

const baseHelp = computed(() => {
  if (props.kind === 'RETENCION' && form.retentionType === 'RENTA')
    return 'Importe bruto del recibo por honorarios (sin descuentos).'
  return 'Importe total del comprobante con IGV: sobre él se calcula la tasa. Se propone al elegir el comprobante.'
})
</script>

<template>
  <form :id="formId" class="space-y-5" novalidate @submit.prevent="onSubmit">
    <FormSectionCard title="Operación" subtitle="Dirección y comprobante vinculado" :help="meta.directionHelp">
      <div class="space-y-4">
        <OptionCardGroup
          v-model="form.direction"
          :options="meta.directionOptions"
          label="Dirección"
          :help="meta.directionHelp"
          :columns="2"
        />
        <FormCombobox
          v-model="form.invoiceId"
          :options="invoiceOptions"
          :label="invoiceLabel"
          required
          :loading="loadingInvoices"
          :error="err('invoiceId')"
          empty-text="No hay comprobantes en el periodo activo"
          :help="`Toda ${meta.singular} se vincula a un comprobante del periodo: el RUC y la razón social se toman de él y su saldo se actualiza.`"
        />
        <div
          v-if="selectedInvoice"
          class="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 p-3 text-sm sm:grid-cols-4 dark:border-gray-800"
        >
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400">{{ source === 'SALES' ? 'Cliente' : 'Proveedor' }}</p>
            <p class="truncate font-medium text-gray-800 dark:text-white/90">{{ selectedInvoice.counterpartyName }}</p>
            <p class="font-mono text-xs text-gray-400">{{ selectedInvoice.counterpartyRuc }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400">Emisión</p>
            <p class="text-gray-800 dark:text-white/90">{{ fmtDate(selectedInvoice.issueDate) }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400">Total con IGV</p>
            <p class="font-mono text-gray-800 dark:text-white/90">{{ fmtPen(selectedInvoice.totalAmount) }}</p>
          </div>
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400">Saldo</p>
            <p class="font-mono text-gray-800 dark:text-white/90">{{ fmtPen(selectedInvoice.balanceAmount) }}</p>
          </div>
        </div>
        <BaseAlert v-if="belowThreshold" type="warning" title="Operación de S/ 700 o menos">
          El total del comprobante no supera S/ {{ threshold }}: normalmente no corresponde {{ meta.singular }}.
          Verifique antes de registrar.
        </BaseAlert>
      </div>
    </FormSectionCard>

    <FormSectionCard title="Cálculo" subtitle="Tasa, base e importe">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormInput
          v-model="form.date"
          type="date"
          :label="kind === 'DETRACCION' ? 'Fecha de la operación' : 'Fecha de emisión'"
          required
          :error="err('date')"
          :help="kind === 'DETRACCION' ? 'Define qué tasa SPOT está vigente. Debe caer en el periodo activo.' : 'Fecha del comprobante de retención o percepción. Debe caer en el periodo activo.'"
        />
        <FormInput
          v-if="kind === 'DETRACCION'"
          v-model="form.certificateNumber"
          label="N.º de constancia de depósito"
          required
          :error="err('certificateNumber')"
          help="Número de la constancia del Banco de la Nación. Si aún no se deposita, regístrelo al hacer el depósito."
        />
        <FormSelect
          v-if="kind === 'DETRACCION'"
          v-model="form.rateId"
          class="md:col-span-2"
          :options="rateOptions"
          label="Bien o servicio (tabla SPOT)"
          required
          :loading="loadingRates"
          :error="err('rateId')"
          :hint="rateHint"
          help="Tabla de detracciones vigente a la fecha de la operación (RS 183-2004/SUNAT). Ej.: arrendamiento 10%, otros servicios empresariales —arquitectura y diseño— 12%, contratos de construcción 4%."
        />
        <FormSelect
          v-if="kind === 'RETENCION'"
          v-model="form.retentionType"
          :options="retentionTypeOptions"
          label="Tipo de retención"
          help="Retención IGV: 3% del total con IGV (solo agentes designados). Renta de cuarta categoría: 8% de los recibos por honorarios."
        />
        <FormSelect
          v-if="kind === 'PERCEPCION'"
          v-model="form.perceptionRate"
          :options="perceptionRateOptions"
          label="Tasa de percepción"
          help="2% en general; 0.5% si el comprador es agente de percepción; 1% en combustibles."
        />
        <FormInput
          v-model="form.base"
          type="number"
          min="0"
          step="0.01"
          label="Base (S/)"
          required
          :error="err('base')"
          :help="baseHelp"
        />
        <FormInput
          v-model="form.ratePercent"
          type="number"
          min="0"
          step="0.01"
          label="Tasa (%)"
          help="Se completa con la tasa vigente; cámbiela solo si SUNAT indica otra para la operación."
        />
        <FormInput
          :model-value="form.amount"
          type="number"
          min="0"
          step="0.01"
          :label="`Importe de la ${meta.singular} (S/)`"
          required
          :error="err('amount')"
          help="Base × tasa, redondeado a 2 decimales. Puede corregirlo si el comprobante indica otro importe."
          @update:model-value="onAmountInput"
        />
      </div>
    </FormSectionCard>

    <BaseAlert v-if="kind === 'DETRACCION' && form.direction === 'PRACTICED'" type="info" title="Depósito en el Banco de la Nación">
      {{ BN_DEPOSIT_HELP }}
    </BaseAlert>
    <BaseAlert v-else-if="kind === 'DETRACCION'" type="info" title="Detracción sufrida">
      El cliente deposita en la cuenta de detracciones de la empresa en el Banco de la Nación; ese saldo solo puede usarse
      para pagar tributos. Se rebaja del saldo por cobrar del comprobante.
    </BaseAlert>
  </form>
</template>
