<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useOrderMutations } from '../composables/useProduccionSales'
import { BALANCE_EPSILON, readDecisionRequired } from '../../domain/order-rules'
import type { OrderRefundDecision, ProduccionOrderDetail } from '../../domain/sales.types'
/**
 * ProduccionPedidoCancelModal — cancela el pedido. Si hay cobro neto, el backend pide decidir
 * (409 `requiresRefundDecision`): o se registra primero la devolución (pago REFUND, enlace a Pagos;
 * con cobro neto 0 ya no hay decisión) o se elige «Dejar saldo a favor» (KEEP_CREDIT, con nota).
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ order: ProduccionOrderDetail }>()
const emit = defineEmits<{ 'go-payments': [] }>()

const { format } = useProduccionMoney()
const { cancel } = useOrderMutations()

const note = ref('')
const decision = ref<Extract<OrderRefundDecision, 'KEEP_CREDIT'> | ''>('')
/** Cobro neto conocido (de la ficha o del 409). */
const paid = ref(0)
const currency = ref<CurrencyCode>('PEN')
const needsDecision = computed(() => paid.value > BALANCE_EPSILON)

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    note.value = ''
    decision.value = ''
    paid.value = props.order.balance.paid
    currency.value = props.order.currency
  },
  { immediate: true },
)

const error = computed(() => (needsDecision.value && decision.value !== 'KEEP_CREDIT' ? 'Registre la devolución en Pagos o elija dejar el saldo a favor' : ''))
const submitted = ref(false)

async function submit() {
  submitted.value = true
  if (error.value) return
  try {
    const r = await cancel.mutateAsync({
      id: props.order.id,
      payload: {
        ...(decision.value ? { refundDecision: decision.value } : {}),
        note: note.value.trim() || null,
      },
    })
    open.value = false
    const extra = [
      r.cancelledDeliveries ? `${r.cancelledDeliveries} entrega(s) programada(s) cancelada(s)` : '',
      r.workOrderStillOpen ? 'La OT sigue abierta: ciérrela o cancélela en Taller' : '',
    ]
      .filter(Boolean)
      .join('. ')
    void markapAlert.toast.success('Pedido cancelado', extra || undefined)
  } catch (e) {
    const d = readDecisionRequired(e)
    if (d?.requiresRefundDecision) {
      paid.value = d.paid ?? paid.value
      currency.value = d.currency ?? currency.value
      decision.value = ''
      submitted.value = false
      return
    }
    void markapAlert.toast.error('No se pudo cancelar', getApiErrorMessage(e))
  }
}

function goPayments() {
  open.value = false
  emit('go-payments')
}
</script>

<template>
  <BaseModal v-model="open" title="Cancelar pedido" size="md">
    <div class="space-y-4 text-sm">
      <p class="text-gray-600 dark:text-gray-400">
        {{ order.code }} — {{ order.clientName }}. Las entregas programadas se cancelan; la OT (si existe) no se cierra sola.
      </p>

      <template v-if="needsDecision">
        <BaseAlert type="warning" title="El pedido tiene cobros">
          Cobrado neto: <strong>{{ format(paid, currency) }}</strong>. Indique qué hacer con ese dinero.
        </BaseAlert>
        <div class="space-y-2">
          <div class="rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800">
            <span class="font-medium text-gray-800 dark:text-white/90">¿Devolvió el dinero?</span>
            <span class="block text-xs text-gray-500">
              Registre primero un pago de tipo «Devolución» por {{ format(paid, currency) }} en la pestaña Pagos; con el cobro
              neto en cero el pedido se cancela sin pedir decisión.
              <BaseButton variant="link" size="sm" @click.prevent="goPayments">Ir a Pagos</BaseButton>
            </span>
          </div>
          <label class="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800">
            <input v-model="decision" type="radio" value="KEEP_CREDIT" class="mt-1" />
            <span>
              <span class="font-medium text-gray-800 dark:text-white/90">Dejar saldo a favor</span>
              <span class="block text-xs text-gray-500">El cliente conserva {{ format(paid, currency) }} a cuenta; se anota en el pedido.</span>
            </span>
          </label>
        </div>
        <p v-if="submitted && error" class="text-xs text-error-500">{{ error }}</p>
      </template>

      <FormTextarea
        v-model="note"
        label="Nota"
        help="Opcional. Se guarda en el pedido junto con la cancelación, para saber después por qué se canceló."
        :rows="2"
        placeholder="Motivo de la cancelación o acuerdo con el cliente"
      />
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Volver</BaseButton>
        <BaseButton variant="danger" icon="lucide:circle-x" :loading="cancel.isPending.value" @click="submit">Cancelar pedido</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
