<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { formatMoney } from '../../../../domain/currency'
import { parseAmount, previewTransferFx, roundAmount } from '../../../../domain/document-rules'
import {
  useDocumentPeriod,
  useResolvedExchangeRate,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import {
  useContabilidadBankAccounts,
  useContabilidadCashBoxes,
  useContabilidadCreateTreasuryTransfer,
} from '../composables/useContabilidadTreasury'
/**
 * Transferencia entre cajas y bancos. Entre monedas distintas se indican ambos importes
 * (lo que sale y lo que llega); cada lado se valoriza en soles a su TC y la diferencia va
 * a ganancia (776) o pérdida (676) por diferencia de cambio.
 */

const open = defineModel<boolean>('open', { required: true })
const formId = `contabilidad-transferencia-${useId()}`

const { data: cashData } = useContabilidadCashBoxes()
const { data: bankData } = useContabilidadBankAccounts()
const create = useContabilidadCreateTreasuryTransfer()

interface AccountOption {
  value: string
  label: string
  type: 'CASH' | 'BANK'
  currency: string
}
const accounts = computed<AccountOption[]>(() => [
  ...(cashData.value?.cashBoxes ?? [])
    .filter((c) => c.isActive)
    .map((c) => ({ value: `CASH:${c.id}`, label: `Caja · ${c.name} · PEN`, type: 'CASH' as const, currency: 'PEN' })),
  ...(bankData.value?.bankAccounts ?? [])
    .filter((b) => b.isActive)
    .map((b) => ({
      value: `BANK:${b.id}`,
      label: `${b.bankName} · ${b.accountNumber} · ${b.currency}`,
      type: 'BANK' as const,
      currency: b.currency,
    })),
])

const form = reactive({ from: '', to: '', date: '', amount: '', toAmount: '', fromRate: '', toRate: '', description: '' })
const submitted = ref(false)
const dateRef = computed(() => form.date)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(dateRef)

watch(open, (isOpen) => {
  if (!isOpen) return
  Object.assign(form, { from: '', to: '', date: defaultDate.value, amount: '', toAmount: '', fromRate: '', toRate: '', description: '' })
  submitted.value = false
})

const from = computed(() => accounts.value.find((a) => a.value === form.from) ?? null)
const to = computed(() => accounts.value.find((a) => a.value === form.to) ?? null)
const toOptions = computed(() => accounts.value.filter((a) => a.value !== form.from))
const fromCurrency = computed(() => from.value?.currency ?? 'PEN')
const toCurrency = computed(() => to.value?.currency ?? 'PEN')
const sameCurrency = computed(() => fromCurrency.value === toCurrency.value)
const fromForeign = computed(() => (fromCurrency.value !== 'PEN' ? fromCurrency.value : ''))
const toForeign = computed(() => (toCurrency.value !== 'PEN' ? toCurrency.value : ''))

const fromResolved = useResolvedExchangeRate(fromForeign, dateRef, 'ASSET')
const toResolved = useResolvedExchangeRate(toForeign, dateRef, 'ASSET')
watch(fromResolved.rate, (r) => {
  if (r) form.fromRate = String(r)
})
watch(toResolved.rate, (r) => {
  if (r) form.toRate = String(r)
})
watch(fromForeign, (c) => {
  form.fromRate = c && fromResolved.rate.value ? String(fromResolved.rate.value) : ''
})
watch(toForeign, (c) => {
  form.toRate = c && toResolved.rate.value ? String(toResolved.rate.value) : ''
})

const fromRate = computed(() => (fromForeign.value ? parseAmount(form.fromRate) : null))
const toRate = computed(() => (toForeign.value ? parseAmount(form.toRate) : null))
const amount = computed(() => parseAmount(form.amount))
const toAmount = computed(() => (sameCurrency.value ? amount.value : parseAmount(form.toAmount)))

/** Propone el importe de llegada convirtiendo con los TC del día. */
function suggestToAmount() {
  if (sameCurrency.value || !(amount.value > 0)) return
  const pen = fromForeign.value ? (fromRate.value ?? 0) * amount.value : amount.value
  const value = toForeign.value ? (toRate.value ? pen / toRate.value : 0) : pen
  if (value > 0) form.toAmount = roundAmount(value).toFixed(2)
}

const preview = computed(() =>
  from.value && to.value && amount.value > 0 && toAmount.value > 0
    ? previewTransferFx({
        fromCurrency: fromCurrency.value,
        fromAmount: amount.value,
        fromRate: fromRate.value,
        toCurrency: toCurrency.value,
        toAmount: toAmount.value,
        toRate: toRate.value,
      })
    : null,
)

const errors = computed(() => ({
  from: form.from ? '' : 'Seleccione el origen.',
  to: !form.to ? 'Seleccione el destino.' : form.to === form.from ? 'El destino debe ser distinto al origen.' : '',
  date: !form.date ? 'Indique la fecha.' : periodError.value,
  amount: amount.value > 0 ? '' : 'Ingrese el importe que sale.',
  toAmount: !sameCurrency.value && !(toAmount.value > 0) ? 'Ingrese el importe que llega.' : '',
  fromRate: fromForeign.value && !(fromRate.value! > 0) ? 'Ingrese el TC.' : '',
  toRate: toForeign.value && !sameCurrency.value && !(toRate.value! > 0) ? 'Ingrese el TC.' : '',
  description: form.description.trim() ? '' : 'Describa la transferencia.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean) || !from.value || !to.value) return
  const [, fromId] = from.value.value.split(':')
  const [, toId] = to.value.value.split(':')
  try {
    await create.mutateAsync({
      periodId: periodId.value,
      fromType: from.value.type,
      fromCashBoxId: from.value.type === 'CASH' ? fromId : null,
      fromBankAccountId: from.value.type === 'BANK' ? fromId : null,
      toType: to.value.type,
      toCashBoxId: to.value.type === 'CASH' ? toId : null,
      toBankAccountId: to.value.type === 'BANK' ? toId : null,
      amount: roundAmount(amount.value),
      toAmount: sameCurrency.value ? null : roundAmount(toAmount.value),
      fromExchangeRate: fromRate.value,
      toExchangeRate: sameCurrency.value ? fromRate.value : toRate.value,
      movementDate: form.date,
      description: form.description.trim(),
    })
    open.value = false
  } catch {
    void 0
  }
}

const RATE_HELP =
  'TC SBS del día (3 decimales). Si no hubo publicación ese día se usa la última. Valoriza cada lado en soles para el asiento.'
</script>

<template>
  <BaseModal v-model="open" title="Nueva transferencia" size="lg" :persistent="create.isPending.value">
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <FormSectionCard title="Origen" subtitle="De dónde sale el dinero">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect v-model="form.from" class="sm:col-span-2" :options="accounts" label="Caja o cuenta de origen" :error="err('from')" />
          <FormInput
            v-model="form.amount"
            :label="`Importe que sale (${fromCurrency})`"
            inputmode="decimal"
            help="En la moneda de la cuenta de origen."
            required
            :error="err('amount')"
            @blur="suggestToAmount"
          />
          <FormInput
            v-if="fromForeign"
            v-model="form.fromRate"
            :label="`TC ${fromCurrency} (S/ por 1)`"
            inputmode="decimal"
            :help="RATE_HELP"
            :hint="fromResolved.hint.value"
            required
            :error="err('fromRate')"
          />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Destino" subtitle="A dónde llega">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect v-model="form.to" class="sm:col-span-2" :options="toOptions" label="Caja o cuenta de destino" :error="err('to')" />
          <template v-if="to && !sameCurrency">
            <FormInput
              v-model="form.toAmount"
              :label="`Importe que llega (${toCurrency})`"
              inputmode="decimal"
              help="Entre monedas distintas indique lo que efectivamente llegó (según la constancia del banco). Se propone convirtiendo con los TC del día."
              required
              :error="err('toAmount')"
            />
            <FormInput
              v-if="toForeign"
              v-model="form.toRate"
              :label="`TC ${toCurrency} (S/ por 1)`"
              inputmode="decimal"
              :help="RATE_HELP"
              :hint="toResolved.hint.value"
              required
              :error="err('toRate')"
            />
          </template>
        </div>
      </FormSectionCard>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput v-model="form.date" type="date" label="Fecha" help="Define el periodo contable; debe estar abierto." required :error="err('date')" />
        <FormInput v-model="form.description" label="Glosa" placeholder="Ej.: fondeo de caja chica" required :error="err('description')" />
      </div>

      <div v-if="preview" class="rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-800">
        <p v-if="preview.error" class="text-error-500">{{ preview.error }}</p>
        <dl v-else class="space-y-1.5">
          <div class="flex justify-between gap-3"><dt class="text-gray-500">Sale (en soles)</dt><dd class="tabular-nums">{{ formatMoney(preview.fromPen, 'PEN') }}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-gray-500">Llega (en soles)</dt><dd class="tabular-nums">{{ formatMoney(preview.toPen, 'PEN') }}</dd></div>
          <div class="flex justify-between gap-3 border-t border-gray-100 pt-1.5 font-medium dark:border-gray-800">
            <dt class="flex items-center gap-1">
              Diferencia de cambio
              <HelpTooltip :size="13" width="w-72" text="Lo que llega menos lo que sale, ambos en soles. Positivo: ganancia por diferencia de cambio (776). Negativo: pérdida (676)." />
            </dt>
            <dd class="tabular-nums" :class="preview.fxDifference > 0 ? 'text-success-600' : preview.fxDifference < 0 ? 'text-error-600' : ''">
              {{ preview.fxDifference > 0 ? 'Ganancia ' : preview.fxDifference < 0 ? 'Pérdida ' : '' }}{{ formatMoney(Math.abs(preview.fxDifference), 'PEN') }}
            </dd>
          </div>
        </dl>
      </div>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="create.isPending.value" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:arrow-left-right" :loading="create.isPending.value">Transferir</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
