<script setup lang="ts">
import { ref, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import { formatCurrency, toCalendarDateString } from '@shared/utils/formatters'
import CompanyAccountSelect from '@modules/company-accounts/presentation/components/CompanyAccountSelect.vue'
/**
 * Registrar el pago de una comisión a un asesor: fecha y cuenta de la empresa
 * desde la que salió el dinero.
 */
const props = defineProps<{
  title: string
  amount: number
  currency: string
  loading?: boolean
}>()
const open = defineModel<boolean>({ required: true })
const emit = defineEmits<{ confirm: [payment: { paidAt: string; accountId: string }] }>()

const paidAt = ref(toCalendarDateString())
const accountId = ref<string | null>(null)
const error = ref('')
watch(open, (v) => {
  if (!v) return
  paidAt.value = toCalendarDateString()
  accountId.value = null
  error.value = ''
})

function submit() {
  if (!paidAt.value) return void (error.value = 'Indica la fecha de pago.')
  if (!accountId.value) return void (error.value = 'Selecciona la cuenta desde la que se pagó.')
  error.value = ''
  emit('confirm', { paidAt: paidAt.value, accountId: accountId.value })
}
</script>

<template>
  <BaseModal v-model="open" :title="title" size="sm">
    <form id="commission-payout-form" class="space-y-4" @submit.prevent="submit">
      <p class="text-sm text-gray-500 dark:text-gray-400">
        Monto: <span class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ formatCurrency(props.amount, props.currency) }}</span>
      </p>
      <FormInput v-model="paidAt" type="date" label="Fecha de pago" required />
      <CompanyAccountSelect v-model="accountId" application-slug="ventas" :currency="currency" label="Cuenta desde la que se pagó" />
      <p v-if="error" class="text-sm text-error-500 dark:text-error-400">{{ error }}</p>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" @click="open = false">Cancelar</BaseButton>
        <BaseButton type="submit" form="commission-payout-form" variant="primary" icon="lucide:circle-check" :loading="loading">
          Confirmar pago
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
