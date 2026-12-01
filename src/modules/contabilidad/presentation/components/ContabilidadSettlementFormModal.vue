<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { formatMoney } from '../../domain/currency'
import { parseAmount, previewFxSettlement, roundAmount } from '../../domain/document-rules'
import {
  useContabilidadBankAccounts,
  useContabilidadCashBoxes,
} from '../../features/tesoreria/presentation/composables/useContabilidadTreasury'
import { useDocumentPeriod, useResolvedExchangeRate } from '../composables/useContabilidadDocumentSupport'
/**
 * Cobro (ventas) o pago (compras) de un comprobante: caja o banco, importe en la moneda de
 * la cuenta, tipo de cambio del día (compra para cobros, venta para pagos) y vista previa de
 * la diferencia de cambio (776 ganancia / 676 pérdida). Emite `submit` con el cuerpo común.
 */

export interface SettlementInvoiceOption {
  id: string
  fullNumber: string
  partyName: string
  currencyCode: string
  exchangeRate: string | null
  /** Saldo que se puede cobrar/pagar, en soles (al TC del comprobante). */
  openBalancePen: string
}

export interface SettlementSubmit {
  invoiceId: string
  periodId: string
  amount: number
  exchangeRate: number | null
  date: string
  description: string
  sourceType: 'CASH' | 'BANK'
  cashBoxId: string | null
  bankAccountId: string | null
}

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    kind: 'COLLECTION' | 'PAYMENT'
    invoices: SettlementInvoiceOption[]
    presetInvoiceId?: string | null
    saving?: boolean
  }>(),
  { presetInvoiceId: null, saving: false },
)
const emit = defineEmits<{ submit: [value: SettlementSubmit] }>()

const isCollection = computed(() => props.kind === 'COLLECTION')
const formId = `contabilidad-settlement-${useId()}`

const { data: cashData } = useContabilidadCashBoxes()
const { data: bankData } = useContabilidadBankAccounts()
const cashBoxes = computed(() => (cashData.value?.cashBoxes ?? []).filter((c) => c.isActive))
const banks = computed(() => (bankData.value?.bankAccounts ?? []).filter((b) => b.isActive))

const form = reactive({
  invoiceId: '',
  sourceType: 'BANK' as 'CASH' | 'BANK',
  accountId: '',
  date: '',
  amount: '',
  exchangeRate: '',
  description: '',
})
const submitted = ref(false)
const dateRef = computed(() => form.date)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(dateRef)

watch(open, (isOpen) => {
  if (!isOpen) return
  form.invoiceId = props.presetInvoiceId ?? ''
  form.sourceType = banks.value.length ? 'BANK' : 'CASH'
  form.accountId = accountOptions.value[0]?.value ?? ''
  form.date = defaultDate.value
  form.amount = ''
  form.exchangeRate = ''
  form.description = ''
  submitted.value = false
})

const invoice = computed(() => props.invoices.find((i) => i.id === form.invoiceId) ?? null)
const invoiceOptions = computed(() =>
  props.invoices.map((i) => ({
    value: i.id,
    label: `${i.fullNumber} · ${i.partyName}`,
    description: `Saldo ${formatMoney(i.openBalancePen, 'PEN')}${i.currencyCode !== 'PEN' ? ` · ${i.currencyCode}` : ''}`,
  })),
)

const accountOptions = computed(() =>
  form.sourceType === 'CASH'
    ? cashBoxes.value.map((c) => ({ value: c.id, label: `${c.name} · S/` }))
    : banks.value.map((b) => ({ value: b.id, label: `${b.bankName} · ${b.accountNumber} · ${b.currency}` })),
)
watch(
  [() => form.sourceType, accountOptions],
  () => {
    if (!accountOptions.value.some((o) => o.value === form.accountId)) form.accountId = accountOptions.value[0]?.value ?? ''
  },
  { immediate: true },
)

const paymentCurrency = computed(() => {
  if (form.sourceType === 'CASH') return 'PEN'
  return banks.value.find((b) => b.id === form.accountId)?.currency ?? 'PEN'
})
const invoiceCurrency = computed(() => invoice.value?.currencyCode ?? 'PEN')
const foreignCurrency = computed(() =>
  paymentCurrency.value !== 'PEN' ? paymentCurrency.value : invoiceCurrency.value !== 'PEN' ? invoiceCurrency.value : '',
)
const needsRate = computed(() => !!foreignCurrency.value)

const { rate: resolvedRate, hint: rateHint } = useResolvedExchangeRate(
  foreignCurrency,
  dateRef,
  isCollection.value ? 'COLLECTION' : 'PAYMENT',
)
watch(resolvedRate, (r) => {
  if (r && needsRate.value) form.exchangeRate = String(r)
})
watch(needsRate, (need) => {
  if (!need) form.exchangeRate = ''
  else if (resolvedRate.value) form.exchangeRate = String(resolvedRate.value)
})

const dayRate = computed(() => (needsRate.value ? parseAmount(form.exchangeRate) : null))
const openPen = computed(() => Number(invoice.value?.openBalancePen ?? 0))

/** Saldo pendiente expresado en la moneda de la cuenta. */
const suggestedAmount = computed(() => {
  const inv = invoice.value
  if (!inv) return null
  const book = Number(inv.exchangeRate ?? 0)
  const day = dayRate.value ?? 0
  if (paymentCurrency.value === invoiceCurrency.value) {
    return invoiceCurrency.value === 'PEN' ? openPen.value : book > 0 ? roundAmount(openPen.value / book) : null
  }
  if (invoiceCurrency.value !== 'PEN') return book > 0 && day > 0 ? roundAmount((openPen.value / book) * day) : null
  return day > 0 ? roundAmount(openPen.value / day) : null
})
function fillBalance() {
  if (suggestedAmount.value && suggestedAmount.value > 0) form.amount = suggestedAmount.value.toFixed(2)
}
watch(
  () => [form.invoiceId, form.accountId, suggestedAmount.value] as const,
  () => {
    if (!form.amount) fillBalance()
  },
)
watch(
  () => [form.invoiceId, form.accountId] as const,
  () => fillBalance(),
)

const preview = computed(() =>
  invoice.value
    ? previewFxSettlement({
        kind: props.kind,
        invoiceCurrency: invoiceCurrency.value,
        invoiceExchangeRate: invoice.value.exchangeRate ? Number(invoice.value.exchangeRate) : null,
        invoiceOpenBalancePen: openPen.value,
        paymentCurrency: paymentCurrency.value,
        paymentAmount: parseAmount(form.amount),
        dayExchangeRate: dayRate.value,
      })
    : null,
)

const errors = computed(() => ({
  invoiceId: form.invoiceId ? '' : 'Seleccione el comprobante.',
  accountId: form.accountId ? '' : form.sourceType === 'CASH' ? 'No hay cajas activas.' : 'No hay cuentas bancarias activas.',
  date: !form.date ? 'Indique la fecha.' : periodError.value,
  amount: preview.value?.error && !/cambio/.test(preview.value.error) ? preview.value.error : parseAmount(form.amount) > 0 ? '' : 'Ingrese el importe.',
  exchangeRate: needsRate.value && !(dayRate.value! > 0) ? 'Ingrese el tipo de cambio del día.' : '',
}))
const err = (k: keyof typeof errors.value) => (submitted.value || (k === 'amount' && form.amount) ? errors.value[k] : '')

const RATE_HELP = computed(() =>
  isCollection.value
    ? 'Tipo de cambio SBS de compra del día del cobro (3 decimales). Si no hay publicación ese día se usa la última. El comprobante se cancela a su TC de registro; la diferencia va a 776 (ganancia) o 676 (pérdida).'
    : 'Tipo de cambio SBS de venta del día del pago (3 decimales). Si no hay publicación ese día se usa la última. El comprobante se cancela a su TC de registro; la diferencia va a 776 (ganancia) o 676 (pérdida).',
)

function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  emit('submit', {
    invoiceId: form.invoiceId,
    periodId: periodId.value,
    amount: roundAmount(parseAmount(form.amount)),
    exchangeRate: needsRate.value ? dayRate.value : null,
    date: form.date,
    description:
      form.description.trim() ||
      `${isCollection.value ? 'Cobro' : 'Pago'} ${invoice.value?.fullNumber ?? ''}`.trim(),
    sourceType: form.sourceType,
    cashBoxId: form.sourceType === 'CASH' ? form.accountId : null,
    bankAccountId: form.sourceType === 'BANK' ? form.accountId : null,
  })
}

const SOURCE_OPTIONS = computed(() => [
  { value: 'BANK', label: 'Banco', icon: 'lucide:landmark', description: 'Depósito o transferencia' },
  { value: 'CASH', label: 'Caja', icon: 'lucide:wallet', description: 'Efectivo, en soles' },
])
const fx = computed(() => preview.value?.fxDifference ?? 0)
</script>

<template>
  <BaseModal v-model="open" :title="isCollection ? 'Registrar cobro' : 'Registrar pago'" size="lg" :persistent="saving">
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <FormCombobox
        v-model="form.invoiceId"
        :options="invoiceOptions"
        label="Comprobante"
        :help="isCollection ? 'Facturas y boletas con saldo por cobrar.' : 'Comprobantes con saldo por pagar al proveedor (sin la detracción pendiente de depositar).'"
        placeholder="Buscar por número o nombre…"
        empty-text="No hay comprobantes con saldo"
        required
        :disabled="!!presetInvoiceId"
        :error="err('invoiceId')"
      />
      <OptionCardGroup
        v-model="form.sourceType"
        :options="SOURCE_OPTIONS"
        :label="isCollection ? '¿Dónde ingresa el dinero?' : '¿De dónde sale el dinero?'"
        :columns="2"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormSelect
          v-model="form.accountId"
          class="sm:col-span-2"
          :options="accountOptions"
          :label="form.sourceType === 'CASH' ? 'Caja' : 'Cuenta bancaria'"
          help="El importe se registra en la moneda de esta cuenta."
          :error="err('accountId')"
        />
        <FormInput
          v-model="form.date"
          type="date"
          :label="isCollection ? 'Fecha de cobro' : 'Fecha de pago'"
          help="Define el periodo contable del asiento; debe estar abierto."
          required
          :error="err('date')"
        />
        <FormInput
          v-model="form.amount"
          :label="`Importe (${paymentCurrency})`"
          inputmode="decimal"
          help="En la moneda de la caja o cuenta. Puede ser parcial; por defecto se propone el saldo pendiente."
          required
          :error="err('amount')"
        >
          <template #suffix>
            <button type="button" class="text-xs font-medium text-brand-500 hover:underline" @click="fillBalance">Saldo</button>
          </template>
        </FormInput>
        <FormInput
          v-if="needsRate"
          v-model="form.exchangeRate"
          class="sm:col-span-2"
          :label="`Tipo de cambio ${isCollection ? 'compra' : 'venta'} (S/ por 1 ${foreignCurrency})`"
          inputmode="decimal"
          :help="RATE_HELP"
          :hint="rateHint"
          required
          :error="err('exchangeRate')"
        />
        <FormInput
          v-model="form.description"
          class="sm:col-span-2"
          label="Glosa"
          help="Descripción del movimiento de caja/banco y del asiento. Si la deja vacía se usa «Cobro/Pago» + número."
        />
      </div>

      <div v-if="invoice && preview" class="rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-800">
        <dl class="space-y-1.5">
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500">Saldo del comprobante</dt>
            <dd class="tabular-nums">{{ formatMoney(openPen, 'PEN') }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500">{{ isCollection ? 'Ingresa a caja/banco' : 'Sale de caja/banco' }}</dt>
            <dd class="tabular-nums">{{ formatMoney(preview.cashPen, 'PEN') }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500">Se aplica al comprobante</dt>
            <dd class="tabular-nums">
              {{ formatMoney(preview.appliedPen, 'PEN') }}
              <span v-if="preview.appliedForeign !== null" class="text-xs text-gray-500">({{ formatMoney(preview.appliedForeign, invoiceCurrency) }})</span>
            </dd>
          </div>
          <div v-if="needsRate" class="flex justify-between gap-3">
            <dt class="flex items-center gap-1 text-gray-500">
              Diferencia de cambio
              <HelpTooltip :size="13" width="w-72" text="Diferencia entre lo que entra/sale de caja al TC del día y lo que se cancela del comprobante a su TC de registro. Ganancia → 776; pérdida → 676." />
            </dt>
            <dd class="tabular-nums" :class="fx > 0 ? 'text-success-600' : fx < 0 ? 'text-error-600' : ''">
              {{ fx > 0 ? 'Ganancia ' : fx < 0 ? 'Pérdida ' : '' }}{{ formatMoney(Math.abs(fx), 'PEN') }}
            </dd>
          </div>
          <div class="flex justify-between gap-3 border-t border-gray-100 pt-1.5 font-medium dark:border-gray-800">
            <dt>Saldo después</dt>
            <dd class="tabular-nums">{{ formatMoney(Math.max(0, preview.remainingPen), 'PEN') }}</dd>
          </div>
        </dl>
      </div>
      <BaseAlert v-if="submitted && periodError" type="error">{{ periodError }}</BaseAlert>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="saving" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="saving">
          {{ isCollection ? 'Registrar cobro' : 'Registrar pago' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
