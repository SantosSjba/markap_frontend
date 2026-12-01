<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FileDropzone from '@shared/presentation/components/forms/FileDropzone.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useDeliveryMutations, useProduccionOrderDetail } from '../composables/useProduccionSales'
import { hasPendingBalance, readDecisionRequired } from '../../domain/order-rules'
import type { ProduccionDeliveryDetail } from '../../domain/sales.types'
/**
 * ProduccionEntregaMarcarModal — marca la entrega como realizada. Si el pedido tiene saldo por
 * cobrar (o el backend responde 409 `requiresBalanceOverride`) exige un motivo y ofrece el enlace
 * a registrar el pago. La guía firmada es opcional y se sube con la entrega.
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ delivery: ProduccionDeliveryDetail }>()

const router = useRouter()
const { format } = useProduccionMoney()
const { markDelivered, uploadSignedGuide } = useDeliveryMutations()

const orderId = computed(() => props.delivery.orderId)
const { data: order } = useProduccionOrderDetail(orderId)

const deliveredAt = ref('')
const reason = ref('')
const submitted = ref(false)
const guideDrop = ref<File | File[] | null>(null)
/** Saldo informado por el 409 (prevalece sobre el de la ficha del pedido). */
const override = ref<{ pending: number; currency: CurrencyCode } | null>(null)

const pendingInfo = computed(() => {
  if (override.value) return override.value
  const o = order.value
  return o && o.id === orderId.value && hasPendingBalance(o.balance.pending)
    ? { pending: o.balance.pending, currency: o.currency }
    : null
})
const reasonRequired = computed(() => !!pendingInfo.value)
const reasonError = computed(() =>
  submitted.value && reasonRequired.value && reason.value.trim().length < 3 ? 'Indique el motivo (mínimo 3 caracteres)' : '',
)

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    deliveredAt.value = toCalendarDateString()
    reason.value = ''
    submitted.value = false
    override.value = null
    guideDrop.value = null
  },
  { immediate: true },
)

async function submit() {
  submitted.value = true
  if (reasonRequired.value && reason.value.trim().length < 3) return
  try {
    await markDelivered.mutateAsync({
      id: props.delivery.id,
      payload: {
        deliveredAt: deliveredAt.value || null,
        ...(reasonRequired.value ? { balanceOverrideReason: reason.value.trim() } : {}),
      },
    })
    const guide = Array.isArray(guideDrop.value) ? guideDrop.value[0] : guideDrop.value
    if (guide) {
      try {
        await uploadSignedGuide.mutateAsync({ id: props.delivery.id, file: guide })
      } catch (e) {
        void markapAlert.toast.warning('La entrega se marcó, pero no se adjuntó la guía', `${getApiErrorMessage(e)} Adjúntela desde la pestaña Documentos.`)
      }
    }
    open.value = false
    void markapAlert.toast.success('Entrega realizada')
  } catch (e) {
    const d = readDecisionRequired(e)
    if (d?.requiresBalanceOverride) {
      override.value = { pending: d.pending ?? 0, currency: d.currency ?? props.delivery.currency }
      submitted.value = false
      return
    }
    void markapAlert.toast.error('No se pudo marcar la entrega', getApiErrorMessage(e))
  }
}

function goPayments() {
  open.value = false
  void router.push({ name: 'produccion-ventas-pedido-detalle', params: { id: orderId.value }, query: { tab: 'pagos' } })
}
</script>

<template>
  <BaseModal v-model="open" title="Marcar como entregada" size="md">
    <div class="space-y-4 text-sm">
      <p class="text-gray-600 dark:text-gray-400">{{ delivery.code }} · {{ delivery.linesSummary }}</p>
      <FormInput
        v-model="deliveredAt"
        type="date"
        label="Fecha de entrega"
        help="Día en que el cliente recibió los muebles. Si fue otro día, cámbiela aquí."
      />
      <template v-if="pendingInfo">
        <BaseAlert type="warning" title="El pedido tiene saldo por cobrar">
          Pendiente: <strong>{{ format(pendingInfo.pending, pendingInfo.currency) }}</strong>.
          Puede registrar el pago antes o entregar indicando el motivo.
          <BaseButton variant="link" size="sm" @click="goPayments">Registrar pago</BaseButton>
        </BaseAlert>
        <FormTextarea
          v-model="reason"
          label="Motivo para entregar con saldo"
          help="El pedido aún debe dinero. Explique por qué se entrega igual; queda registrado en la entrega."
          required
          :rows="2"
          placeholder="Ej. El cliente paga el saldo contra factura a 15 días"
          :error="reasonError"
        />
      </template>
      <FileDropzone
        v-model="guideDrop"
        label="Guía firmada (opcional)"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        :max-size="10 * 1024 * 1024"
        hint="Guía de remisión firmada por quien recibe, como constancia. PDF, imagen u Office (hasta 10 MB); también puede adjuntarla después en Documentos."
      />
      <p class="text-xs text-gray-500 dark:text-gray-400">
        Las líneas que salen de stock terminado descuentan el stock del mueble.
      </p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:package-check" :loading="markDelivered.isPending.value" @click="submit">
          {{ pendingInfo ? 'Entregar con saldo' : 'Confirmar entrega' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
