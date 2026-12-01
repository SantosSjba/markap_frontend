<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { formatMoney } from '../../domain/currency'
import {
  DOCUMENT_TYPE,
  DOCUMENT_TYPE_LABELS,
  computeDocumentTotals,
  formatDocDate,
  parseAmount,
  roundAmount,
  salesSeriesKeyFor,
} from '../../domain/document-rules'
import { TAX_AFFECTATION_LABELS as SALES_TAX_AFFECTATION_LABELS } from '../../domain/document.types'
import {
  useDocumentPeriod,
  useDocumentSeriesList,
  useDocumentTaxRate,
  useSeriesPreview,
} from '../composables/useContabilidadDocumentSupport'
import ContabilidadDocumentTotalsAside from './ContabilidadDocumentTotalsAside.vue'
/**
 * Nota de crédito o débito (ventas o compras). Modifica un solo comprobante (RS 048-2026):
 * hereda su moneda, tipo de cambio y afectación (solo lectura). En ventas la serie y el
 * número son automáticos (serie F…/B… configurada); en compras se copian del proveedor.
 */

export interface NoteInvoiceOption {
  id: string
  fullNumber: string
  partyName: string
  documentType: string
  currencyCode: string
  exchangeRate: string | null
  taxAffectation: string
  issueDate: string
  /** Saldo pendiente en soles. */
  balancePen: string
}

export interface NoteSubmit {
  invoiceId: string
  periodId: string
  series: string | null
  number: string | null
  issueDate: string
  taxableBase: number
  reason: string | null
}

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    side: 'SALES' | 'PURCHASE'
    noteKind: 'CREDIT' | 'DEBIT'
    invoices: NoteInvoiceOption[]
    presetInvoiceId?: string | null
    saving?: boolean
  }>(),
  { presetInvoiceId: null, saving: false },
)
const emit = defineEmits<{ submit: [value: NoteSubmit] }>()

const formId = `contabilidad-note-${useId()}`
const isCredit = computed(() => props.noteKind === 'CREDIT')
const title = computed(() => `${isCredit.value ? 'Nueva nota de crédito' : 'Nueva nota de débito'}${props.side === 'PURCHASE' ? ' de proveedor' : ''}`)

const form = reactive({
  invoiceId: '',
  issueDate: '',
  manualNumber: false,
  series: '',
  number: '',
  taxableBase: '',
  reason: '',
})
const submitted = ref(false)
const dateRef = computed(() => form.issueDate)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(dateRef)

watch(open, (isOpen) => {
  if (!isOpen) return
  form.invoiceId = props.presetInvoiceId ?? ''
  form.issueDate = defaultDate.value
  form.manualNumber = props.side === 'PURCHASE'
  form.series = ''
  form.number = ''
  form.taxableBase = ''
  form.reason = ''
  submitted.value = false
})

const invoice = computed(() => props.invoices.find((i) => i.id === form.invoiceId) ?? null)
const invoiceOptions = computed(() =>
  props.invoices.map((i) => ({
    value: i.id,
    label: `${i.fullNumber} · ${i.partyName}`,
    description: `${DOCUMENT_TYPE_LABELS[i.documentType] ?? i.documentType} · ${formatDocDate(i.issueDate)} · saldo ${formatMoney(i.balancePen, 'PEN')}`,
  })),
)

const currency = computed(() => invoice.value?.currencyCode ?? 'PEN')
const fxRate = computed(() => (invoice.value?.exchangeRate ? Number(invoice.value.exchangeRate) : null))
const taxable = computed(() => (invoice.value?.taxAffectation ?? 'TAXABLE') === 'TAXABLE')
const invoiceDate = computed(() => invoice.value?.issueDate?.slice(0, 10) ?? '')
const { rate, query: rateQuery } = useDocumentTaxRate(invoiceDate)

const seriesKey = computed(() =>
  props.side === 'SALES' && invoice.value
    ? salesSeriesKeyFor(isCredit.value ? DOCUMENT_TYPE.NOTA_CREDITO : DOCUMENT_TYPE.NOTA_DEBITO, invoice.value.documentType)
    : null,
)
// Lista de series configuradas (sin efectos) + siguiente número de la que corresponde.
const { data: seriesList } = useDocumentSeriesList()
const configuredSeries = computed(
  () => seriesList.value?.find((s) => s.seriesKey === seriesKey.value && s.isActive) ?? null,
)
const { data: seriesPreview } = useSeriesPreview(computed(() => configuredSeries.value?.seriesKey ?? null))
const seriesError = computed(() => !!seriesKey.value && !!seriesList.value && !configuredSeries.value)
const nextSeriesNumber = computed(() => seriesPreview.value?.number ?? configuredSeries.value?.nextPreview ?? '')
const autoNumber = computed(() => props.side === 'SALES' && !form.manualNumber)

const totals = computed(() =>
  computeDocumentTotals({
    base: parseAmount(form.taxableBase),
    taxable: taxable.value,
    rate: rate.value ?? { igvPercent: 0, ipmPercent: 0 },
    exchangeRate: fxRate.value,
  }),
)

const errors = computed(() => {
  const base = parseAmount(form.taxableBase)
  const balance = Number(invoice.value?.balancePen ?? 0)
  return {
    invoiceId: form.invoiceId ? '' : 'Seleccione el comprobante que modifica.',
    issueDate: !form.issueDate
      ? 'Indique la fecha.'
      : invoiceDate.value && form.issueDate < invoiceDate.value
        ? 'No puede ser anterior al comprobante.'
        : periodError.value,
    series: !autoNumber.value && !form.series.trim() ? 'Indique la serie.' : '',
    number: !autoNumber.value && !form.number.trim() ? 'Indique el número.' : '',
    taxableBase: !(base > 0)
      ? 'Ingrese la base.'
      : isCredit.value && invoice.value && totals.value.totalPen > roundAmount(balance) + 0.001
        ? `Supera el saldo del comprobante (${formatMoney(balance, 'PEN')}).`
        : '',
    reason: form.reason.trim() ? '' : 'Indique el motivo.',
  }
})
const err = (k: keyof typeof errors.value) => (submitted.value || (k === 'taxableBase' && form.taxableBase) ? errors.value[k] : '')

function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  emit('submit', {
    invoiceId: form.invoiceId,
    periodId: periodId.value,
    series: autoNumber.value ? null : form.series.trim().toUpperCase(),
    number: autoNumber.value ? null : form.number.trim(),
    issueDate: form.issueDate,
    taxableBase: roundAmount(parseAmount(form.taxableBase)),
    reason: form.reason.trim() || null,
  })
}
</script>

<template>
  <BaseModal v-model="open" :title="title" size="xl" :persistent="saving">
    <form :id="formId" class="grid grid-cols-1 items-start gap-5 xl:grid-cols-3" novalidate @submit.prevent="submit">
      <div class="space-y-5 xl:col-span-2">
        <FormSectionCard
          title="Comprobante que modifica"
          subtitle="Una nota modifica un solo comprobante"
          help="Desde el 01/01/2027 cada nota de crédito o débito debe referir a un único comprobante (RS 048-2026). La nota hereda su moneda, tipo de cambio y afectación."
        >
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormCombobox
              v-model="form.invoiceId"
              class="sm:col-span-3"
              :options="invoiceOptions"
              label="Comprobante"
              placeholder="Buscar por número o nombre…"
              empty-text="No hay comprobantes vigentes"
              required
              :disabled="!!presetInvoiceId"
              :error="err('invoiceId')"
            />
            <FormInput :model-value="currency" label="Moneda" help="Heredada del comprobante." disabled />
            <FormInput
              :model-value="fxRate ? fxRate.toFixed(3) : '—'"
              label="Tipo de cambio"
              help="El del comprobante: la nota se registra al mismo TC para no generar diferencias."
              disabled
            />
            <FormInput
              :model-value="invoice ? (SALES_TAX_AFFECTATION_LABELS[invoice.taxAffectation] ?? invoice.taxAffectation) : '—'"
              label="Afectación"
              help="Gravada, exonerada o inafecta: la misma del comprobante."
              disabled
            />
          </div>
        </FormSectionCard>

        <FormSectionCard title="Datos de la nota" :subtitle="isCredit ? 'Descuento, devolución o anulación parcial' : 'Intereses, penalidades o aumento de valor'">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              v-model="form.issueDate"
              type="date"
              label="Fecha de emisión"
              help="Define el periodo contable; debe estar abierto y no ser anterior al comprobante."
              required
              :error="err('issueDate')"
            />
            <FormInput
              v-model="form.taxableBase"
              :label="`Base imponible (${currency})`"
              inputmode="decimal"
              :help="isCredit ? 'Valor sin IGV que se descuenta. El IGV/IPM se calcula con la tasa del comprobante. No puede superar su saldo.' : 'Valor sin IGV que se agrega. El IGV/IPM se calcula con la tasa del comprobante.'"
              required
              :error="err('taxableBase')"
            />
            <template v-if="side === 'SALES'">
              <div class="sm:col-span-2 rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-white/3">
                <span class="text-gray-500">Número: </span>
                <span v-if="autoNumber" class="font-mono font-medium whitespace-nowrap">
                  Automático{{ nextSeriesNumber ? ` (${nextSeriesNumber})` : seriesError ? ' — serie no configurada' : '' }}
                </span>
                <span v-else class="text-gray-600">manual</span>
              </div>
              <FormCheckbox
                v-model="form.manualNumber"
                class="sm:col-span-2"
                label="Indicar serie y número"
                help="Solo para notas emitidas fuera del sistema. Lo normal es el correlativo automático de la serie configurada (FC01/BC01, FD01/BD01)."
              />
            </template>
            <template v-if="!autoNumber">
              <FormInput
                v-model="form.series"
                label="Serie"
                :placeholder="side === 'SALES' ? configuredSeries?.sunatSeries || 'FC01' : 'F001'"
                :help="side === 'PURCHASE' ? 'Serie de la nota emitida por el proveedor.' : 'Serie SUNAT de 4 caracteres.'"
                maxlength="4"
                input-class="font-mono uppercase"
                required
                :error="err('series')"
              />
              <FormInput
                v-model="form.number"
                label="Número"
                inputmode="numeric"
                maxlength="8"
                input-class="font-mono"
                required
                :error="err('number')"
              />
            </template>
            <FormTextarea
              v-model="form.reason"
              class="sm:col-span-2"
              label="Motivo"
              help="Sustento de la nota (catálogo 09/10 de SUNAT: anulación, descuento, devolución, intereses…). Se imprime en el comprobante."
              :rows="2"
              required
              :error="err('reason')"
            />
          </div>
        </FormSectionCard>
      </div>
      <ContabilidadDocumentTotalsAside
        :totals="totals"
        :rate="rate"
        :currency="currency"
        :exchange-rate="fxRate"
        :taxable="taxable"
        :rate-loading="rateQuery.isFetching.value"
        title="Totales de la nota"
        in-modal
      >
        <p v-if="invoice" class="text-xs text-gray-500 dark:text-gray-400">
          Saldo actual del comprobante: <strong class="tabular-nums">{{ formatMoney(invoice.balancePen, 'PEN') }}</strong>
        </p>
      </ContabilidadDocumentTotalsAside>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="saving" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="saving">Registrar nota</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
