<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import type { CurrencyCode } from '@shared/utils/money'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionPaymentMethodOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import { useOrderMutations } from '../composables/useProduccionSales'
import { formatDateTime, PAYMENT_KIND_LABELS } from '../labels'
import type { ProduccionPayment } from '../../domain/sales.types'
/**
 * ProduccionPaymentsTable — pagos de un pedido (los anulados quedan tachados: auditoría).
 * Con `canVoid` permite anular un pago con motivo opcional.
 */

const props = withDefaults(
  defineProps<{
    orderId: string
    payments: ProduccionPayment[]
    currency: CurrencyCode
    loading?: boolean
    canVoid?: boolean
  }>(),
  { loading: false, canVoid: false },
)

const { format } = useProduccionMoney()
const { labelOf } = useProduccionPaymentMethodOptions()
const { voidPayment } = useOrderMutations()

const rows = computed(() => [...props.payments].sort((a, b) => a.paidAt.localeCompare(b.paidAt)))

const voidOpen = ref(false)
const voidTarget = ref<ProduccionPayment | null>(null)
const voidReason = ref('')
function openVoid(p: ProduccionPayment) {
  voidTarget.value = p
  voidReason.value = ''
  voidOpen.value = true
}
async function doVoid() {
  const p = voidTarget.value
  if (!p) return
  const ok = await markapAlert.confirmDanger({
    title: '¿Anular el pago?',
    text: `${PAYMENT_KIND_LABELS[p.kind]} de ${format(p.amount, p.currency)}. Queda en la lista como anulado y el saldo se recalcula.`,
    confirmText: 'Anular pago',
  })
  if (!ok) return
  try {
    await voidPayment.mutateAsync({ id: props.orderId, paymentId: p.id, reason: voidReason.value.trim() || null })
    voidOpen.value = false
    void markapAlert.toast.success('Pago anulado')
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseCard padding="none" class="block overflow-hidden">
    <LoadingState v-if="loading && !rows.length" class="py-10" />
    <div v-else-if="!rows.length" class="px-4 py-10 text-center">
      <AppIcon icon="lucide:wallet" :size="28" class="mx-auto mb-2 text-gray-400" />
      <p class="text-sm text-gray-500 dark:text-gray-400">Sin pagos registrados.</p>
    </div>
    <div v-else class="overflow-x-auto">
      <table class="min-w-full text-sm">
        <thead>
          <tr class="border-b border-gray-200 text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400">
            <th class="px-4 py-2">Fecha</th>
            <th class="px-4 py-2">Tipo</th>
            <th class="px-4 py-2 text-right">Monto</th>
            <th class="px-4 py-2">Forma de pago</th>
            <th class="px-4 py-2">Referencia</th>
            <th class="px-4 py-2">Estado</th>
            <th class="w-10 px-2 py-2" />
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          <tr v-for="p in rows" :key="p.id" :class="p.status === 'VOID' ? 'text-gray-400 line-through' : ''">
            <td class="whitespace-nowrap px-4 py-2">{{ formatDateTime(p.paidAt) }}</td>
            <td class="px-4 py-2">{{ PAYMENT_KIND_LABELS[p.kind] ?? p.kind }}</td>
            <td class="whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums" :class="p.kind === 'REFUND' && p.status !== 'VOID' ? 'text-error-600 dark:text-error-500' : ''">
              {{ p.kind === 'REFUND' ? '− ' : '' }}{{ format(p.amount, p.currency || currency) }}
            </td>
            <td class="px-4 py-2">{{ labelOf(p.methodCode) }}</td>
            <td class="px-4 py-2">
              {{ p.reference ?? '—' }}
              <span v-if="p.notes" class="block max-w-64 truncate text-xs text-gray-500 no-underline" :title="p.notes">{{ p.notes }}</span>
            </td>
            <td class="px-4 py-2 no-underline"><ProduccionStatusBadge kind="payment" :status="p.status" /></td>
            <td class="px-2 py-2 text-right">
              <IconButton v-if="canVoid && p.status === 'PAID'" icon="lucide:ban" label="Anular pago" size="xs" @click="openVoid(p)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="voidOpen" title="Anular pago" size="sm">
      <div class="space-y-3 text-sm">
        <p v-if="voidTarget" class="text-gray-600 dark:text-gray-400">
          {{ PAYMENT_KIND_LABELS[voidTarget.kind] }} del {{ formatDateTime(voidTarget.paidAt) }} por
          <strong>{{ format(voidTarget.amount, voidTarget.currency) }}</strong>.
        </p>
        <FormTextarea
          v-model="voidReason"
          label="Motivo (opcional)"
          :rows="2"
          placeholder="Ej. Pago registrado dos veces"
          help="El pago no se borra: queda tachado como anulado y deja de contar en lo cobrado."
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="voidOpen = false">Cancelar</BaseButton>
          <BaseButton variant="danger" icon="lucide:ban" :loading="voidPayment.isPending.value" @click="doVoid">Anular</BaseButton>
        </div>
      </template>
    </BaseModal>
  </BaseCard>
</template>
