<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadCurrencies } from '../../../../presentation/composables/useContabilidadCurrencies'
import {
  DETRACCION_THRESHOLD_PEN,
  DOCUMENT_TYPE,
  IDENTITY_DOC_TYPE,
  IDENTITY_DOC_TYPE_SHORT,
  PURCHASE_MAX_RECORDING_PERIODS,
  RENTA_4TA_RATE_PERCENT,
  RENTA_4TA_THRESHOLD_PEN,
  computeDocumentTotals,
  detraccionApplies,
  parseAmount,
  purchaseHasIgvCredit,
  purchaseRecordingViolation,
  renta4taRetention,
  roundAmount,
} from '../../../../domain/document-rules'
import ContabilidadDocumentTotalsAside from '../../../../presentation/components/ContabilidadDocumentTotalsAside.vue'
import {
  useDocumentPeriod,
  useDocumentTaxRate,
  useResolvedExchangeRate,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import { useMovementAccountOptions } from '../../../../presentation/composables/useMovementAccountOptions'
import { defaultPurchaseAccount, purchaseAccountClassLabel, purchaseSeriesPlaceholder } from '../../domain/purchase-rules'
import {
  PURCHASE_DOCUMENT_TYPE_OPTIONS,
  PURCHASE_TAX_AFFECTATION,
  PURCHASE_TAX_AFFECTATION_OPTIONS,
  type ContabilidadSupplierDTO,
  type CreatePurchaseInvoiceBody,
} from '../../domain/purchases.types'
/**
 * ContabilidadCompraForm — registro de comprobante de compra: tipo (tabla 10), serie y número
 * del proveedor, fecha de emisión y de registro (hasta 12 periodos), moneda y TC venta,
 * afectación, base y cuenta de gasto. Recibos por honorarios: retención de 4ta (8%) o
 * suspensión. La detracción ya no se indica aquí: se registra en Tributos vinculada al comprobante.
 */

const props = withDefaults(
  defineProps<{
    formId: string
    suppliers: ContabilidadSupplierDTO[]
    loadingSuppliers?: boolean
    saving?: boolean
  }>(),
  { loadingSuppliers: false, saving: false },
)
const emit = defineEmits<{ submit: [body: CreatePurchaseInvoiceBody]; 'new-supplier': [] }>()

const form = reactive({
  documentType: DOCUMENT_TYPE.FACTURA as string,
  supplierId: '',
  series: '',
  number: '',
  issueDate: '',
  accountingDate: '',
  dueDate: '',
  currencyCode: 'PEN',
  exchangeRate: '',
  taxAffectation: PURCHASE_TAX_AFFECTATION.TAXABLE as string,
  taxableBase: '',
  expenseAccountId: '',
  renta4taSuspended: false,
  notes: '',
})
const submitted = ref(false)

const accountingDateRef = computed(() => form.accountingDate || form.issueDate)
const issueDateRef = computed(() => form.issueDate)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(accountingDateRef)
watch(
  defaultDate,
  (d) => {
    if (!form.issueDate) form.issueDate = d
  },
  { immediate: true },
)
defineExpose({
  setSupplier(id: string) {
    form.supplierId = id
  },
})

const isRh = computed(() => form.documentType === DOCUMENT_TYPE.RECIBO_HONORARIOS)
const hasCredit = computed(() => purchaseHasIgvCredit(form.documentType))
watch(isRh, (rh) => {
  if (rh) form.taxAffectation = 'NON_TAXABLE'
})

const supplierOptions = computed(() =>
  props.suppliers
    .filter((s) => s.isActive)
    .map((s) => ({
      value: s.id,
      label: s.businessName,
      description: `${IDENTITY_DOC_TYPE_SHORT[s.identityDocType] ?? 'Doc.'} ${s.documentNumber ?? s.ruc}${s.isNonDomiciled ? ' · no domiciliado' : ''}`,
    })),
)
const supplier = computed(() => props.suppliers.find((s) => s.id === form.supplierId) ?? null)

const { data: currencies } = useContabilidadCurrencies()
const currencyOptions = computed(() =>
  (currencies.value?.length ? currencies.value : [{ code: 'PEN', name: 'Soles' }]).map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` })),
)
const isForeign = computed(() => form.currencyCode !== 'PEN')
const currencyRef = computed(() => form.currencyCode)
const { rate: dayRate, hint: rateHint } = useResolvedExchangeRate(currencyRef, issueDateRef, 'PURCHASE')
watch(dayRate, (r) => {
  if (r && isForeign.value) form.exchangeRate = String(r)
})
watch(isForeign, (f) => {
  form.exchangeRate = f && dayRate.value ? String(dayRate.value) : ''
})
const fx = computed(() => (isForeign.value ? parseAmount(form.exchangeRate) : null))

const { rate, query: rateQuery } = useDocumentTaxRate(issueDateRef)
const taxable = computed(() => form.taxAffectation === PURCHASE_TAX_AFFECTATION.TAXABLE)
const totals = computed(() =>
  computeDocumentTotals({
    base: parseAmount(form.taxableBase),
    taxable: taxable.value,
    rate: rate.value ?? { igvPercent: 0, ipmPercent: 0 },
    exchangeRate: fx.value && fx.value > 0 ? fx.value : null,
  }),
)
const retention4ta = computed(() => (isRh.value ? renta4taRetention(totals.value.totalPen, form.renta4taSuspended) : 0))

const { options: expenseOptions, isLoading: loadingAccounts } = useMovementAccountOptions(['60', '62', '63', '64', '65', '33', '34'])
watch(
  expenseOptions,
  (opts) => {
    const preferred = defaultPurchaseAccount(opts)
    if (!form.expenseAccountId && preferred) form.expenseAccountId = preferred.value
  },
  { immediate: true },
)

const expenseAccountOptions = computed(() =>
  expenseOptions.value.map((o) => ({ value: o.value, label: o.label, description: purchaseAccountClassLabel(o.code) || undefined })),
)

const recordingError = computed(() => purchaseRecordingViolation(form.issueDate, form.accountingDate || form.issueDate))
const errors = computed(() => ({
  supplierId: !form.supplierId
    ? 'Seleccione el proveedor.'
    : form.documentType === DOCUMENT_TYPE.FACTURA && supplier.value && supplier.value.identityDocType !== IDENTITY_DOC_TYPE.RUC && !supplier.value.isNonDomiciled
      ? 'Las facturas las emiten proveedores con RUC.'
      : '',
  series: form.series.trim() ? '' : 'Indique la serie del proveedor.',
  number: form.number.trim() ? '' : 'Indique el número.',
  issueDate: form.issueDate ? '' : 'Indique la fecha de emisión.',
  accountingDate: recordingError.value ?? periodError.value,
  dueDate: form.dueDate && form.dueDate < form.issueDate ? 'No puede ser anterior a la emisión.' : '',
  exchangeRate: isForeign.value && !(fx.value! > 0) ? 'Ingrese el tipo de cambio.' : '',
  taxableBase: parseAmount(form.taxableBase) > 0 ? '' : isRh.value ? 'Ingrese el monto del recibo.' : 'Ingrese la base imponible.',
  expenseAccountId: form.expenseAccountId ? '' : 'Seleccione la cuenta de gasto.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value || (k === 'accountingDate' && form.accountingDate) ? errors.value[k] : '')
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))

function submit() {
  submitted.value = true
  if (hasErrors.value) return
  const base = roundAmount(parseAmount(form.taxableBase))
  emit('submit', {
    supplierId: form.supplierId,
    periodId: periodId.value,
    documentType: form.documentType,
    series: form.series.trim().toUpperCase(),
    number: form.number.trim(),
    issueDate: form.issueDate,
    accountingDate: form.accountingDate || null,
    dueDate: form.dueDate || null,
    taxAffectation: form.taxAffectation,
    currencyCode: form.currencyCode,
    exchangeRate: isForeign.value ? fx.value : null,
    foreignTaxableBase: isForeign.value ? base : null,
    expenseAccountId: form.expenseAccountId,
    taxableBase: isForeign.value ? totals.value.basePen : base,
    ...(isRh.value ? { renta4taSuspended: form.renta4taSuspended } : {}),
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form :id="formId" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="submit">
    <div class="space-y-6 xl:col-span-2">
      <FormSectionCard
        title="Comprobante del proveedor"
        subtitle="Tipo, serie, número y fechas"
        help="Copie los datos tal como figuran en el comprobante recibido. Proveedor + tipo + serie + número no pueden repetirse."
      >
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            v-model="form.documentType"
            class="sm:col-span-2"
            :options="PURCHASE_DOCUMENT_TYPE_OPTIONS"
            label="Tipo de comprobante"
            help="Tabla 10 de SUNAT. Solo facturas (y recibos de servicios públicos) dan derecho a crédito fiscal; en boletas, tickets y recibos por honorarios el IGV va al costo."
          />
          <div class="flex items-end gap-2 sm:col-span-2">
            <FormCombobox
              v-model="form.supplierId"
              class="min-w-0 flex-1"
              :options="supplierOptions"
              :loading="loadingSuppliers"
              label="Proveedor"
              placeholder="Buscar por nombre o documento…"
              empty-text="Sin resultados: registre un proveedor nuevo"
              required
              :error="err('supplierId')"
            />
            <BaseButton type="button" variant="outline" icon="lucide:user-plus" class="mb-0.5 shrink-0" :class="err('supplierId') ? 'mb-6' : ''" @click="emit('new-supplier')">
              Nuevo
            </BaseButton>
          </div>
          <FormInput v-model="form.series" label="Serie" :placeholder="purchaseSeriesPlaceholder(form.documentType)" maxlength="4" input-class="font-mono uppercase" help="Serie impresa en el comprobante (4 caracteres): F001 o E001 en facturas, B001 o EB01 en boletas, E001 en recibos por honorarios electrónicos." required :error="err('series')" />
          <FormInput v-model="form.number" label="Número" inputmode="numeric" maxlength="8" input-class="font-mono" required :error="err('number')" />
          <FormInput v-model="form.issueDate" type="date" label="Fecha de emisión" help="Fecha del comprobante. Define la tasa IGV + IPM y el tipo de cambio." required :error="err('issueDate')" />
          <FormInput
            v-model="form.accountingDate"
            type="date"
            label="Fecha de registro"
            :help="`Fecha de anotación en el registro de compras (define el periodo contable). Vacía = la de emisión. Puede ser hasta ${PURCHASE_MAX_RECORDING_PERIODS} periodos después del mes de emisión; el periodo debe estar abierto.`"
            :error="err('accountingDate')"
          />
          <FormInput v-model="form.dueDate" type="date" label="Vencimiento" help="Opcional. Fecha límite de pago; después el saldo figura como vencido." :error="err('dueDate')" />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Importe" subtitle="Moneda, afectación y cuenta de gasto">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect v-model="form.currencyCode" :options="currencyOptions" label="Moneda" help="Moneda del comprobante. En moneda extranjera se registra en soles al TC de la fecha de emisión." />
          <FormInput
            v-if="isForeign"
            v-model="form.exchangeRate"
            :label="`Tipo de cambio venta (S/ por 1 ${form.currencyCode})`"
            inputmode="decimal"
            help="Compras en moneda extranjera: TC SBS de venta de la fecha de emisión (3 decimales). Si ese día no hubo publicación se usa la última."
            :hint="rateHint"
            required
            :error="err('exchangeRate')"
          />
          <FormSelect
            v-model="form.taxAffectation"
            :options="PURCHASE_TAX_AFFECTATION_OPTIONS"
            label="Afectación"
            :help="isRh ? 'Los recibos por honorarios no llevan IGV.' : 'Gravada: con IGV + IPM. Exonerada o inafecta: sin impuesto.'"
            :disabled="isRh"
          />
          <FormInput
            v-model="form.taxableBase"
            :label="isRh ? `Monto del recibo (${form.currencyCode})` : `Base imponible (${form.currencyCode})`"
            inputmode="decimal"
            :help="isRh ? 'Honorario bruto (renta de 4ta categoría), antes de la retención.' : 'Valor sin impuestos. El IGV, el IPM y el total se calculan al lado.'"
            required
            :error="err('taxableBase')"
          />
          <FormCheckbox
            v-if="isRh"
            v-model="form.renta4taSuspended"
            class="sm:col-span-2"
            label="El emisor tiene suspensión de retenciones de 4ta categoría"
            :help="`Con la constancia de suspensión (formulario 1609) no se retiene. Sin ella, si el recibo supera S/ ${RENTA_4TA_THRESHOLD_PEN} se retiene el ${RENTA_4TA_RATE_PERCENT}% y se declara en el PDT 601.`"
          />
          <FormCombobox
            v-model="form.expenseAccountId"
            class="sm:col-span-2"
            :options="expenseAccountOptions"
            placeholder="Buscar por código o nombre…"
            :loading="loadingAccounts"
            label="Cuenta de gasto o compra"
            help="Cuenta que recibe la base imponible (compras, servicios, tributos, cargas diversas o activo). Sin crédito fiscal, el IGV también va a esta cuenta."
            :error="err('expenseAccountId')"
          />
          <FormTextarea v-model="form.notes" class="sm:col-span-2" label="Notas" :rows="2" placeholder="Observaciones internas (opcional)" />
        </div>
      </FormSectionCard>
    </div>

    <ContabilidadDocumentTotalsAside
      :totals="totals"
      :rate="rate"
      :currency="form.currencyCode"
      :exchange-rate="fx"
      :taxable="taxable"
      :rate-loading="rateQuery.isFetching.value"
      :no-tax-label="isRh ? 'Recibo por honorarios: sin IGV' : form.taxAffectation === 'EXEMPT' ? 'Exonerada: sin IGV' : 'Inafecta: sin IGV'"
    >
      <p v-if="taxable && !hasCredit" class="rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
        Este tipo de comprobante no da crédito fiscal: el IGV + IPM se suma al gasto.
      </p>
      <template v-if="isRh">
        <div class="flex justify-between gap-3 text-sm">
          <span class="text-gray-500">Retención 4ta ({{ RENTA_4TA_RATE_PERCENT }}%)</span>
          <span class="tabular-nums">{{ formatMoney(retention4ta, 'PEN') }}</span>
        </div>
        <div class="flex justify-between gap-3 text-sm font-medium">
          <span>Neto a pagar</span>
          <span class="tabular-nums">{{ formatMoney(totals.totalPen - retention4ta, 'PEN') }}</span>
        </div>
      </template>
      <BaseAlert v-if="taxable && detraccionApplies(totals.totalPen)" type="info" title="¿Sujeto a detracción?">
        Supera S/ {{ DETRACCION_THRESHOLD_PEN }}. Si el servicio o bien está en el anexo de detracciones, regístrela en Tributos vinculándola a este comprobante:
        se descontará de lo que se paga al proveedor.
      </BaseAlert>
      <template #actions>
        <BaseButton type="submit" variant="primary" icon="lucide:save" block :loading="saving" loading-text="Registrando...">Registrar compra</BaseButton>
        <p v-if="submitted && hasErrors" class="text-center text-xs text-error-500">Revise los campos marcados.</p>
      </template>
    </ContabilidadDocumentTotalsAside>
  </form>
</template>
