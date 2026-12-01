<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import { formatMoney } from '../../../../domain/currency'
import { useContabilidadCurrencies } from '../../../../presentation/composables/useContabilidadCurrencies'
import {
  DETRACCION_THRESHOLD_PEN,
  IDENTITY_DOC_TYPE,
  IDENTITY_DOC_TYPE_SHORT,
  computeDocumentTotals,
  detraccionApplies,
  parseAmount,
  roundAmount,
  salesCustomerViolation,
  salesSeriesKeyFor,
} from '../../../../domain/document-rules'
import {
  SALES_DOCUMENT_TYPE,
  SALES_TAX_AFFECTATION,
  SALES_TAX_AFFECTATION_OPTIONS,
  type ContabilidadCustomerDTO,
  type CreateSalesInvoiceBody,
} from '../../domain/sales.types'
import {
  useDocumentPeriod,
  useDocumentTaxRate,
  useDocumentSeriesList,
  useResolvedExchangeRate,
  useSeriesPreview,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import { useMovementAccountOptions } from '../../../../presentation/composables/useMovementAccountOptions'
import ContabilidadDocumentTotalsAside from '../../../../presentation/components/ContabilidadDocumentTotalsAside.vue'
/**
 * ContabilidadVentaForm — registro de factura/boleta: tipo (tabla 10), serie configurada con
 * correlativo automático, cliente según el tipo (factura → RUC; boleta → cualquier documento o
 * «Clientes varios»), moneda y TC compra, afectación, base y cuenta de ingreso. Aside fijo con
 * IGV + IPM a la fecha de emisión (Ley 32387).
 */

const props = withDefaults(
  defineProps<{
    formId: string
    defaultDocumentType?: string
    customers: ContabilidadCustomerDTO[]
    loadingCustomers?: boolean
    saving?: boolean
  }>(),
  { defaultDocumentType: SALES_DOCUMENT_TYPE.FACTURA, loadingCustomers: false, saving: false },
)
const emit = defineEmits<{ submit: [body: CreateSalesInvoiceBody]; 'new-customer': [] }>()

const VARIOS = '__varios__'
const form = reactive({
  documentType: props.defaultDocumentType as string,
  seriesMode: 'AUTO' as 'AUTO' | 'MANUAL',
  series: '',
  number: '',
  issueDate: '',
  dueDate: '',
  customerId: '',
  currencyCode: 'PEN',
  exchangeRate: '',
  taxAffectation: SALES_TAX_AFFECTATION.TAXABLE as string,
  taxableBase: '',
  incomeAccountId: '',
  notes: '',
})
const submitted = ref(false)

const issueDateRef = computed(() => form.issueDate)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(issueDateRef)
watch(
  defaultDate,
  (d) => {
    if (!form.issueDate) form.issueDate = d
  },
  { immediate: true },
)

defineExpose({
  setCustomer(id: string) {
    form.customerId = id
  },
})

// ── Tipo y numeración ──
const DOC_OPTIONS = [
  { value: 'FACTURA', label: 'Factura', description: '01 · a clientes con RUC', icon: 'lucide:file-text' },
  { value: 'BOLETA', label: 'Boleta', description: '03 · DNI, carné o varios', icon: 'lucide:receipt' },
  { value: 'TICKET', label: 'Ticket', description: '12 · máquina registradora', icon: 'lucide:ticket' },
  { value: 'OTRO', label: 'Otro', description: '00 · otros comprobantes', icon: 'lucide:file' },
]
const seriesKey = computed(() => salesSeriesKeyFor(form.documentType))
// Series configuradas (GET document-series, sin efectos) + siguiente número de la elegida.
const { data: seriesList, isFetching: loadingSeries } = useDocumentSeriesList()
const configured = computed(
  () => seriesList.value?.find((s) => s.seriesKey === seriesKey.value && s.isActive) ?? null,
)
const autoSeriesKey = computed(() => (configured.value ? configured.value.seriesKey : null))
const { data: seriesPreview } = useSeriesPreview(autoSeriesKey)
const configuredSeries = computed(() => configured.value?.sunatSeries ?? '')
const nextNumber = computed(() => seriesPreview.value?.number ?? configured.value?.nextPreview ?? '')
const hasAutoSeries = computed(() => !!configured.value)
const seriesMissing = computed(() => !!seriesKey.value && !!seriesList.value && !configured.value)
watch(
  [hasAutoSeries, loadingSeries],
  ([auto, loading]) => {
    if (auto) form.seriesMode = 'AUTO'
    else if (!loading) form.seriesMode = 'MANUAL'
  },
  { immediate: true },
)
const seriesOptions = computed(() => [
  ...(configuredSeries.value
    ? [{ value: 'AUTO', label: `${configuredSeries.value} · correlativo automático` }]
    : []),
  { value: 'MANUAL', label: 'Comprobante emitido fuera del sistema (indicar serie y número)' },
])
const isAuto = computed(() => form.seriesMode === 'AUTO' && hasAutoSeries.value)

// ── Cliente ──
const isFactura = computed(() => form.documentType === SALES_DOCUMENT_TYPE.FACTURA)
const isBoleta = computed(() => form.documentType === SALES_DOCUMENT_TYPE.BOLETA)
const customerOptions = computed(() => {
  const list = props.customers
    .filter((c) => c.isActive && (!isFactura.value || c.identityDocType === IDENTITY_DOC_TYPE.RUC))
    .map((c) => ({
      value: c.id,
      label: c.businessName,
      description: `${IDENTITY_DOC_TYPE_SHORT[c.identityDocType] ?? 'Doc.'} ${c.documentNumber ?? c.ruc}`,
    }))
  return isBoleta.value ? [{ value: VARIOS, label: 'CLIENTES VARIOS', description: 'Sin identificar (menos de S/ 700)' }, ...list] : list
})
watch(
  () => form.documentType,
  () => {
    const valid = customerOptions.value.some((o) => o.value === form.customerId)
    if (!valid) form.customerId = isBoleta.value ? VARIOS : ''
  },
  { immediate: true },
)
const customer = computed(() => props.customers.find((c) => c.id === form.customerId) ?? null)

// ── Moneda, tasa y totales ──
const { data: currencies } = useContabilidadCurrencies()
const currencyOptions = computed(() =>
  (currencies.value?.length ? currencies.value : [{ code: 'PEN', name: 'Soles' }]).map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` })),
)
const isForeign = computed(() => form.currencyCode !== 'PEN')
const currencyRef = computed(() => form.currencyCode)
const { rate: dayRate, hint: rateHint } = useResolvedExchangeRate(currencyRef, issueDateRef, 'SALE')
watch(dayRate, (r) => {
  if (r && isForeign.value) form.exchangeRate = String(r)
})
watch(isForeign, (f) => {
  form.exchangeRate = f && dayRate.value ? String(dayRate.value) : ''
})
const fx = computed(() => (isForeign.value ? parseAmount(form.exchangeRate) : null))

const { rate, query: rateQuery } = useDocumentTaxRate(issueDateRef)
const taxable = computed(() => form.taxAffectation === SALES_TAX_AFFECTATION.TAXABLE)
const totals = computed(() =>
  computeDocumentTotals({
    base: parseAmount(form.taxableBase),
    taxable: taxable.value,
    rate: rate.value ?? { igvPercent: 0, ipmPercent: 0 },
    exchangeRate: fx.value && fx.value > 0 ? fx.value : null,
  }),
)

const { options: incomeOptions, isLoading: loadingAccounts } = useMovementAccountOptions(['70'])
watch(
  incomeOptions,
  (opts) => {
    if (!form.incomeAccountId && opts[0]) form.incomeAccountId = opts[0].value
  },
  { immediate: true },
)

// ── Validación ──
const customerRule = computed(() =>
  salesCustomerViolation({
    documentType: form.documentType,
    customerDocType: form.customerId === VARIOS || !form.customerId ? null : (customer.value?.identityDocType ?? null),
    totalPen: totals.value.totalPen,
  }),
)
const errors = computed(() => ({
  customerId: customerRule.value ?? '',
  issueDate: !form.issueDate ? 'Indique la fecha de emisión.' : periodError.value,
  dueDate: form.dueDate && form.dueDate < form.issueDate ? 'No puede ser anterior a la emisión.' : '',
  series: !isAuto.value && !/^[A-Z0-9]{4}$/.test(form.series.trim().toUpperCase()) ? 'Serie de 4 caracteres (p. ej. F002).' : '',
  number: !isAuto.value && !/^\d{1,8}$/.test(form.number.trim()) ? 'Número de hasta 8 dígitos.' : '',
  exchangeRate: isForeign.value && !(fx.value! > 0) ? 'Ingrese el tipo de cambio.' : '',
  taxableBase: parseAmount(form.taxableBase) > 0 ? '' : 'Ingrese la base imponible.',
  incomeAccountId: form.incomeAccountId ? '' : 'Seleccione la cuenta de ingreso.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))

function submit() {
  submitted.value = true
  if (hasErrors.value) return
  const base = roundAmount(parseAmount(form.taxableBase))
  emit('submit', {
    customerId: form.customerId && form.customerId !== VARIOS ? form.customerId : null,
    periodId: periodId.value,
    documentType: form.documentType,
    series: isAuto.value ? null : form.series.trim().toUpperCase(),
    number: isAuto.value ? null : form.number.trim(),
    issueDate: form.issueDate,
    dueDate: form.dueDate || null,
    taxAffectation: form.taxAffectation,
    currencyCode: form.currencyCode,
    exchangeRate: isForeign.value ? fx.value : null,
    foreignTaxableBase: isForeign.value ? base : null,
    incomeAccountId: form.incomeAccountId,
    taxableBase: isForeign.value ? totals.value.basePen : base,
    notes: form.notes.trim() || null,
  })
}

const numberDisplay = computed(() => {
  if (!isAuto.value) return ''
  return nextNumber.value ? `Automático (${nextNumber.value})` : 'Automático'
})
</script>

<template>
  <form :id="formId" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="submit">
    <div class="space-y-6 xl:col-span-2">
      <FormSectionCard
        title="Comprobante"
        subtitle="Tipo, serie y fechas"
        help="Tipo de comprobante según la tabla 10 de SUNAT. La serie y el correlativo salen de la serie configurada en Configuración; el número se asigna al guardar, sin saltos."
      >
        <div class="space-y-4">
          <OptionCardGroup v-model="form.documentType" :options="DOC_OPTIONS" :columns="4" label="Tipo de comprobante" />
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormSelect
              v-model="form.seriesMode"
              :options="seriesOptions"
              label="Serie"
              :loading="loadingSeries"
              help="Serie configurada en Configuración para este tipo (F… facturas, B… boletas). Use «emitido fuera del sistema» solo para registrar comprobantes que no se numeran aquí."
              :hint="seriesMissing ? 'No hay serie activa para este tipo: indique serie y número o configúrela en Configuración › Series.' : undefined"
            />
            <FormInput
              v-if="isAuto"
              :model-value="numberDisplay"
              label="Número"
              help="Se asigna el siguiente correlativo al guardar (con bloqueo, sin números repetidos ni saltos)."
              input-class="font-mono whitespace-nowrap"
              disabled
            />
            <div v-else class="grid grid-cols-2 gap-3">
              <FormInput v-model="form.series" label="Serie" placeholder="F002" maxlength="4" input-class="font-mono uppercase" required :error="err('series')" />
              <FormInput v-model="form.number" label="Número" inputmode="numeric" maxlength="8" input-class="font-mono" required :error="err('number')" />
            </div>
            <FormInput
              v-model="form.issueDate"
              type="date"
              label="Fecha de emisión"
              help="Define el periodo contable (debe estar abierto) y la tasa IGV + IPM aplicable."
              required
              :error="err('issueDate')"
            />
            <FormInput
              v-model="form.dueDate"
              type="date"
              label="Vencimiento"
              help="Opcional. Fecha límite de pago (venta al crédito); después el saldo figura como vencido."
              :error="err('dueDate')"
            />
          </div>
        </div>
      </FormSectionCard>

      <FormSectionCard
        title="Cliente"
        :subtitle="isFactura ? 'Solo clientes con RUC' : isBoleta ? 'DNI, carné, pasaporte, RUC o clientes varios' : 'Cliente del comprobante'"
        help="La factura solo se emite a clientes con RUC. La boleta acepta cualquier documento; sin identificar («Clientes varios») solo por debajo de S/ 700."
      >
        <template #actions>
          <BaseButton type="button" variant="outline" size="sm" icon="lucide:user-plus" @click="emit('new-customer')">Nuevo cliente</BaseButton>
        </template>
        <FormCombobox
          v-model="form.customerId"
          :options="customerOptions"
          :loading="loadingCustomers"
          label="Cliente"
          placeholder="Buscar por nombre o documento…"
          :empty-text="isFactura ? 'No hay clientes con RUC: registre uno nuevo' : 'Sin resultados'"
          required
          :error="err('customerId')"
        />
      </FormSectionCard>

      <FormSectionCard title="Importe" subtitle="Moneda, afectación y cuenta de ingreso">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            v-model="form.currencyCode"
            :options="currencyOptions"
            label="Moneda"
            help="Moneda del comprobante. En moneda extranjera los importes se registran en soles al tipo de cambio de la fecha de emisión."
          />
          <FormInput
            v-if="isForeign"
            v-model="form.exchangeRate"
            :label="`Tipo de cambio compra (S/ por 1 ${form.currencyCode})`"
            inputmode="decimal"
            help="Ventas en moneda extranjera: TC SBS de compra de la fecha de emisión (3 decimales). Si ese día no hubo publicación se usa la última."
            :hint="rateHint"
            required
            :error="err('exchangeRate')"
          />
          <FormSelect
            v-model="form.taxAffectation"
            :options="SALES_TAX_AFFECTATION_OPTIONS"
            label="Afectación"
            help="Gravada: lleva IGV + IPM. Exonerada o inafecta: sin impuesto (catálogo 07 de SUNAT)."
          />
          <FormInput
            v-model="form.taxableBase"
            :label="`Base imponible (${form.currencyCode})`"
            inputmode="decimal"
            help="Valor de venta sin impuestos. El IGV, el IPM y el total se calculan al lado."
            required
            :error="err('taxableBase')"
          />
          <FormSelect
            v-model="form.incomeAccountId"
            class="sm:col-span-2"
            :options="incomeOptions"
            :loading="loadingAccounts"
            label="Cuenta de ingreso"
            help="Cuenta del elemento 70 (ventas) que recibe la base imponible en el asiento automático."
            :error="err('incomeAccountId')"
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
      :no-tax-label="form.taxAffectation === 'EXEMPT' ? 'Exonerada: sin IGV' : 'Inafecta: sin IGV'"
    >
      <BaseAlert v-if="taxable && detraccionApplies(totals.totalPen)" type="info" title="Posible detracción">
        Supera S/ {{ DETRACCION_THRESHOLD_PEN }}. Si el servicio está sujeto (anexo 3), el cliente deposita la detracción en su cuenta del Banco de la Nación;
        regístrela en Tributos vinculándola a este comprobante.
      </BaseAlert>
      <p v-if="customer" class="text-xs text-gray-500 dark:text-gray-400">
        Cliente: <strong>{{ customer.businessName }}</strong>
        <span class="whitespace-nowrap font-mono">· {{ IDENTITY_DOC_TYPE_SHORT[customer.identityDocType] }} {{ customer.documentNumber ?? customer.ruc }}</span>
      </p>
      <p v-else-if="isBoleta" class="text-xs text-gray-500 dark:text-gray-400">Cliente: CLIENTES VARIOS (máximo {{ formatMoney(699.99, 'PEN') }})</p>
      <template #actions>
        <BaseButton type="submit" variant="primary" icon="lucide:save" block :loading="saving" loading-text="Registrando...">
          Registrar {{ isFactura ? 'factura' : isBoleta ? 'boleta' : 'comprobante' }}
        </BaseButton>
        <p v-if="submitted && hasErrors" class="text-center text-xs text-error-500">Revise los campos marcados.</p>
      </template>
    </ContabilidadDocumentTotalsAside>
  </form>
</template>
