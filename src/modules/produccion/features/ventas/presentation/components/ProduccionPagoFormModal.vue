<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionPaymentMethodOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import { useOrderMutations } from '../composables/useProduccionSales'
import { allowedPaymentKinds, defaultPaymentKind, paymentAmountError, paymentPrefill } from '../../domain/order-rules'
import { parsePriceInput } from '../../domain/quotation-rules'
import type { ProduccionOrderDetail, ProduccionPaymentKind } from '../../domain/sales.types'
import { PAYMENT_KIND_LABELS, PAYMENT_KIND_OPTIONS } from '../labels'
/**
 * ProduccionPagoFormModal — registra un pago del pedido en su moneda.
 * El adelanto se precarga con «adelanto sugerido − cobrado» si aún no hay adelanto; el saldo,
 * con lo pendiente. La devolución no puede superar el cobro neto. Un pedido cancelado solo
 * admite devoluciones; uno entregado, cobros solo si queda saldo (y devolución si hay cobro neto).
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ order: ProduccionOrderDetail }>()

const { format } = useProduccionMoney()
const { options: methodOptions } = useProduccionPaymentMethodOptions()
const { createPayment } = useOrderMutations()

const form = reactive({
  kind: 'DEPOSIT' as ProduccionPaymentKind,
  amount: '',
  paidAt: '',
  methodCode: '',
  reference: '',
  notes: '',
})
const submitted = ref(false)
const cur = computed(() => props.order.currency)
const prefillInput = computed(() => ({
  suggestedDeposit: props.order.suggestedDeposit,
  paid: props.order.balance.paid,
  pending: props.order.balance.pending,
  hasDeposit: props.order.hasDeposit,
}))

const allowedKinds = computed(() => allowedPaymentKinds(props.order))
const kindOptions = computed(() => PAYMENT_KIND_OPTIONS.filter((o) => allowedKinds.value.includes(o.value as ProduccionPaymentKind)))
const KIND_CARD_META: Record<string, { description: string; icon: string }> = {
  DEPOSIT: { description: 'Primer pago del pedido', icon: 'lucide:hand-coins' },
  PARTIAL: { description: 'Pago a cuenta del saldo', icon: 'lucide:coins' },
  BALANCE: { description: 'Cancela lo pendiente', icon: 'lucide:circle-check' },
  REFUND: { description: 'Devuelve al cliente', icon: 'lucide:undo-2' },
}
const kindCards = computed(() =>
  kindOptions.value.map((o) => ({ ...o, description: KIND_CARD_META[o.value]?.description, icon: KIND_CARD_META[o.value]?.icon })),
)

function applyPrefill() {
  const v = paymentPrefill(form.kind, prefillInput.value)
  form.amount = v == null ? '' : String(v)
}

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    submitted.value = false
    const preferred = defaultPaymentKind(props.order)
    form.kind = allowedKinds.value.includes(preferred) ? preferred : (allowedKinds.value[0] ?? preferred)
    form.paidAt = toCalendarDateString()
    form.methodCode = ''
    form.reference = ''
    form.notes = ''
    applyPrefill()
  },
  { immediate: true },
)
watch(
  () => form.kind,
  () => {
    if (open.value) applyPrefill()
  },
)

const amount = computed(() => parsePriceInput(form.amount))
const errors = computed(() => ({
  amount: paymentAmountError(amount.value, form.kind, props.order.balance.paid),
  paidAt: form.paidAt ? '' : 'Ingrese la fecha del pago',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

const hint = computed(() => {
  const b = props.order.balance
  if (form.kind === 'REFUND') return `Cobrado neto: ${format(b.paid, cur.value)}`
  if (form.kind === 'DEPOSIT' && !props.order.hasDeposit)
    return `Adelanto sugerido: ${format(props.order.suggestedDeposit, cur.value)}`
  return `Pendiente: ${format(b.pending, cur.value)}`
})

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    await createPayment.mutateAsync({
      id: props.order.id,
      payload: {
        kind: form.kind,
        amount: amount.value!,
        currency: cur.value,
        paidAt: form.paidAt,
        methodCode: form.methodCode || null,
        reference: form.reference.trim() || null,
        notes: form.notes.trim() || null,
      },
    })
    void markapAlert.toast.success(`${PAYMENT_KIND_LABELS[form.kind]} registrado`, format(amount.value, cur.value))
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Registrar pago" size="lg" persistent>
    <form id="produccion-pago-form" class="space-y-5" novalidate @submit.prevent="submit">
      <OptionCardGroup
        :model-value="form.kind"
        label="Tipo de pago"
        help="Qué es este pago dentro del pedido: adelanto (el primero), a cuenta (parcial), saldo (lo que falta) o devolución al cliente. Cómo se pagó va en «Forma de pago»."
        :columns="kindCards.length === 3 ? 3 : 2"
        :options="kindCards"
        @update:model-value="form.kind = ($event as ProduccionPaymentKind) || form.kind"
      />
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormInput
          v-model="form.amount"
          type="text"
          inputmode="decimal"
          :label="`Monto (${cur})`"
          :help="`Importe en ${cur}, la moneda del pedido. Una devolución no puede superar lo cobrado.`"
          required
          :hint="hint"
          :error="err('amount')"
        />
        <FormInput
          v-model="form.paidAt"
          type="date"
          label="Fecha del pago"
          help="Día en que el dinero se recibió (o se devolvió), no la fecha en que se registra."
          required
          :error="err('paidAt')"
        />
        <FormSelect
          :model-value="form.methodCode"
          :options="[{ value: '', label: 'Sin indicar' }, ...methodOptions]"
          label="Forma de pago"
          help="Medio por el que se pagó (transferencia, efectivo, etc.). Es distinto del «Tipo de pago»."
          @update:model-value="form.methodCode = ($event as string | null) ?? ''"
        />
        <FormInput
          v-model="form.reference"
          label="Referencia"
          placeholder="Ej. N.º de operación"
          help="Número de operación o voucher del banco, para ubicar el pago después. Ej.: 00123456."
        />
      </div>
      <FormTextarea v-model="form.notes" label="Notas" :rows="2" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" form="produccion-pago-form" icon="lucide:save" :loading="createPayment.isPending.value">
          Registrar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
