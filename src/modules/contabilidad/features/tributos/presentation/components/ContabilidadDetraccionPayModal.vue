<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import type { WithholdingRow } from '../../domain/taxes.rules'
import { BN_DEPOSIT_HELP } from '../labels'
import { fmtPen } from '../format'
import {
  useContabilidadPayDetraccion,
  useContabilidadTaxPaymentSources,
} from '../composables/useContabilidadTaxes'

/** Registrar el depósito de una detracción practicada (sale de caja o banco hacia la cuenta BN del proveedor). */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ row: WithholdingRow | null; defaultDate: string }>()

const pay = useContabilidadPayDetraccion()
const { data: sources, isLoading } = useContabilidadTaxPaymentSources(computed(() => open.value))
const form = reactive({ sourceType: 'BANK' as 'CASH' | 'BANK', cashBoxId: '', bankAccountId: '', paymentDate: '', description: '' })
const submitted = reactive({ value: false })

const sourceOptions = [
  { value: 'BANK', label: 'Banco', description: 'Transferencia o depósito desde una cuenta corriente.', icon: 'lucide:landmark' },
  { value: 'CASH', label: 'Caja', description: 'Depósito en efectivo en ventanilla.', icon: 'lucide:wallet' },
]
const cashOptions = computed(() => (sources.value?.cash ?? []).map((s) => ({ value: s.id, label: s.label })))
const bankOptions = computed(() => (sources.value?.bank ?? []).map((s) => ({ value: s.id, label: s.label })))

watch(open, (value) => {
  if (!value || !props.row) return
  submitted.value = false
  form.paymentDate = props.defaultDate
  form.description = `Depósito de detracción ${props.row.reference ?? ''} — ${props.row.counterpartyName}`.trim()
})
watch(sources, (s) => {
  if (!s) return
  if (!form.cashBoxId && s.cash[0]) form.cashBoxId = s.cash[0].id
  if (!form.bankAccountId && s.bank[0]) form.bankAccountId = (s.bank.find((b) => !b.isNationBank) ?? s.bank[0]).id
})

const errors = computed(() => ({
  paymentDate: form.paymentDate ? '' : 'Ingrese la fecha',
  description: form.description.trim() ? '' : 'Ingrese la glosa',
  source:
    form.sourceType === 'CASH'
      ? form.cashBoxId
        ? ''
        : 'Seleccione la caja'
      : form.bankAccountId
        ? ''
        : 'Seleccione la cuenta bancaria',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function onConfirm() {
  submitted.value = true
  if (!props.row || Object.values(errors.value).some(Boolean)) return
  try {
    await pay.mutateAsync({
      id: props.row.id,
      body: {
        paymentDate: form.paymentDate,
        description: form.description.trim(),
        sourceType: form.sourceType,
        cashBoxId: form.sourceType === 'CASH' ? form.cashBoxId : null,
        bankAccountId: form.sourceType === 'BANK' ? form.bankAccountId : null,
      },
    })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Registrar depósito de detracción" size="lg">
    <div v-if="row" class="space-y-4">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        {{ row.counterpartyName }} · {{ row.invoiceFullNumber ?? '—' }} ·
        <span class="font-mono font-semibold">{{ fmtPen(row.amount) }}</span>
      </p>
      <BaseAlert type="info" title="Cuenta de detracciones del proveedor">{{ BN_DEPOSIT_HELP }}</BaseAlert>
      <OptionCardGroup
        v-model="form.sourceType"
        :options="sourceOptions"
        label="Sale de"
        help="Caja o cuenta de la empresa desde la que se hace el depósito; se registra el egreso en tesorería."
      />
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormSelect
          v-if="form.sourceType === 'CASH'"
          v-model="form.cashBoxId"
          :options="cashOptions"
          label="Caja"
          :loading="isLoading"
          :error="err('source')"
        />
        <FormSelect
          v-else
          v-model="form.bankAccountId"
          :options="bankOptions"
          label="Cuenta bancaria"
          :loading="isLoading"
          :error="err('source')"
          help="Cuenta corriente desde la que se paga. La cuenta de detracciones de la propia empresa solo sirve para pagar tributos."
        />
        <FormInput v-model="form.paymentDate" type="date" label="Fecha del depósito" required :error="err('paymentDate')" />
        <FormInput v-model="form.description" class="md:col-span-2" label="Glosa" required :error="err('description')" />
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:check" :loading="pay.isPending.value" loading-text="Registrando..." @click="onConfirm">
          Registrar depósito
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
