<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { formatMoney } from '../../../../domain/currency'
import { convertToPen, parseAmount, roundAmount } from '../../../../domain/document-rules'
import {
  useDocumentPeriod,
  useResolvedExchangeRate,
} from '../../../../presentation/composables/useContabilidadDocumentSupport'
import { useMovementAccountOptions } from '../../../../presentation/composables/useMovementAccountOptions'
import { offsetAccountViolation } from '../../domain/treasury-rules'
import {
  useContabilidadBankAccounts,
  useContabilidadCashBoxes,
  useContabilidadCreateTreasuryMovement,
} from '../composables/useContabilidadTreasury'
/**
 * Ingreso o egreso manual de caja/banco: importe en la moneda de la cuenta, TC si es
 * moneda extranjera y contrapartida (sin cuentas por cobrar/pagar ni de efectivo: esas
 * van por cobros, pagos o transferencias).
 */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    movementType?: 'IN' | 'OUT'
    sourceType?: 'CASH' | 'BANK'
    accountId?: string | null
  }>(),
  { movementType: 'IN', sourceType: 'CASH', accountId: null },
)

const formId = `contabilidad-movimiento-${useId()}`
const { data: cashData } = useContabilidadCashBoxes()
const { data: bankData } = useContabilidadBankAccounts()
const cashBoxes = computed(() => (cashData.value?.cashBoxes ?? []).filter((c) => c.isActive))
const banks = computed(() => (bankData.value?.bankAccounts ?? []).filter((b) => b.isActive))
const create = useContabilidadCreateTreasuryMovement()

const form = reactive({
  movementType: 'IN' as 'IN' | 'OUT',
  sourceType: 'CASH' as 'CASH' | 'BANK',
  accountId: '',
  date: '',
  amount: '',
  exchangeRate: '',
  offsetAccountId: '',
  description: '',
})
const submitted = ref(false)
const dateRef = computed(() => form.date)
const { periodId, error: periodError, defaultDate } = useDocumentPeriod(dateRef)

watch(open, (isOpen) => {
  if (!isOpen) return
  form.movementType = props.movementType
  form.sourceType = props.sourceType
  form.accountId = props.accountId ?? ''
  form.date = defaultDate.value
  form.amount = ''
  form.exchangeRate = ''
  form.offsetAccountId = ''
  form.description = ''
  submitted.value = false
})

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

const currency = computed(() =>
  form.sourceType === 'BANK' ? (banks.value.find((b) => b.id === form.accountId)?.currency ?? 'PEN') : 'PEN',
)
const foreign = computed(() => currency.value !== 'PEN')
const foreignCurrency = computed(() => (foreign.value ? currency.value : ''))
// Entra dinero → TC compra; sale dinero → TC venta
const buy = useResolvedExchangeRate(foreignCurrency, dateRef, 'ASSET')
const sell = useResolvedExchangeRate(foreignCurrency, dateRef, 'LIABILITY')
const dayRate = computed(() => (form.movementType === 'IN' ? buy.rate.value : sell.rate.value))
const rateHint = computed(() => (form.movementType === 'IN' ? buy.hint.value : sell.hint.value))
watch([dayRate, foreign], () => {
  form.exchangeRate = foreign.value && dayRate.value ? String(dayRate.value) : foreign.value ? form.exchangeRate : ''
})
const fx = computed(() => (foreign.value ? parseAmount(form.exchangeRate) : null))
const amountPen = computed(() => {
  const a = parseAmount(form.amount)
  if (!(a > 0)) return 0
  return foreign.value ? (fx.value && fx.value > 0 ? convertToPen(a, fx.value) : 0) : roundAmount(a)
})

const { options: allAccounts, isLoading: loadingAccounts } = useMovementAccountOptions()
const offsetOptions = computed(() =>
  allAccounts.value.filter((o) => !offsetAccountViolation(o.code)).map((o) => ({ value: o.value, label: o.label })),
)

const errors = computed(() => ({
  accountId: form.accountId ? '' : form.sourceType === 'CASH' ? 'No hay cajas activas.' : 'No hay cuentas bancarias activas.',
  date: !form.date ? 'Indique la fecha.' : periodError.value,
  amount: parseAmount(form.amount) > 0 ? '' : 'Ingrese un importe mayor que cero.',
  exchangeRate: foreign.value && !(fx.value! > 0) ? 'Ingrese el tipo de cambio.' : '',
  offsetAccountId: form.offsetAccountId ? '' : 'Seleccione la contrapartida.',
  description: form.description.trim() ? '' : 'Describa el movimiento.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    await create.mutateAsync({
      periodId: periodId.value,
      movementType: form.movementType,
      sourceType: form.sourceType,
      cashBoxId: form.sourceType === 'CASH' ? form.accountId : null,
      bankAccountId: form.sourceType === 'BANK' ? form.accountId : null,
      offsetAccountId: form.offsetAccountId,
      amount: roundAmount(parseAmount(form.amount)),
      exchangeRate: foreign.value ? fx.value : null,
      movementDate: form.date,
      description: form.description.trim(),
    })
    open.value = false
  } catch {
    void 0
  }
}

const TYPE_OPTIONS = [
  { value: 'IN', label: 'Ingreso', icon: 'lucide:arrow-down-left', description: 'Entra dinero' },
  { value: 'OUT', label: 'Egreso', icon: 'lucide:arrow-up-right', description: 'Sale dinero' },
]
const SOURCE_OPTIONS = [
  { value: 'CASH', label: 'Caja', icon: 'lucide:wallet', description: 'Efectivo en soles' },
  { value: 'BANK', label: 'Banco', icon: 'lucide:landmark', description: 'Cuenta bancaria' },
]
</script>

<template>
  <BaseModal v-model="open" :title="form.movementType === 'IN' ? 'Registrar ingreso' : 'Registrar egreso'" size="lg" :persistent="create.isPending.value">
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <OptionCardGroup v-model="form.movementType" :options="TYPE_OPTIONS" label="Tipo" :columns="2" />
        <OptionCardGroup v-model="form.sourceType" :options="SOURCE_OPTIONS" label="Medio" :columns="2" />
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormSelect
          v-model="form.accountId"
          class="sm:col-span-2"
          :options="accountOptions"
          :label="form.sourceType === 'CASH' ? 'Caja' : 'Cuenta bancaria'"
          help="El importe se registra en la moneda de esta caja o cuenta."
          :error="err('accountId')"
        />
        <FormInput
          v-model="form.date"
          type="date"
          label="Fecha"
          help="Define el periodo contable del asiento; debe estar abierto."
          required
          :error="err('date')"
        />
        <FormInput
          v-model="form.amount"
          :label="`Importe (${currency})`"
          inputmode="decimal"
          help="En la moneda de la caja o cuenta bancaria."
          required
          :error="err('amount')"
        />
        <FormInput
          v-if="foreign"
          v-model="form.exchangeRate"
          class="sm:col-span-2"
          :label="`Tipo de cambio (S/ por 1 ${currency})`"
          inputmode="decimal"
          help="TC SBS del día (3 decimales): compra si entra dinero, venta si sale. Si no hubo publicación se usa la última. Convierte el importe a soles para el asiento."
          :hint="rateHint || (amountPen ? `Equivale a ${formatMoney(amountPen, 'PEN')}` : undefined)"
          required
          :error="err('exchangeRate')"
        />
        <FormCombobox
          v-model="form.offsetAccountId"
          class="sm:col-span-2"
          :options="offsetOptions"
          :loading="loadingAccounts"
          label="Contrapartida"
          placeholder="Buscar cuenta por código o nombre…"
          help="Cuenta que recibe el otro lado del asiento (gasto, ingreso, préstamo, aporte…). No se permiten cuentas por cobrar o por pagar (use cobros o pagos) ni cuentas de caja y bancos (use una transferencia)."
          required
          :error="err('offsetAccountId')"
        />
        <FormInput
          v-model="form.description"
          class="sm:col-span-2"
          label="Glosa"
          help="Descripción que aparece en el movimiento y en el asiento."
          required
          :error="err('description')"
        />
      </div>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="create.isPending.value" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="create.isPending.value">
          Registrar {{ form.movementType === 'IN' ? 'ingreso' : 'egreso' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
