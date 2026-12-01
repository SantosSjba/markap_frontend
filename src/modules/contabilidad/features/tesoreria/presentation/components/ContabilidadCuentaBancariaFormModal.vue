<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import { useContabilidadCurrencies } from '../../../../presentation/composables/useContabilidadCurrencies'
import { useMovementAccountOptions } from '../../../../presentation/composables/useMovementAccountOptions'
import type { ContabilidadBankAccountDTO } from '../../domain/treasury.types'
import { useContabilidadCreateBankAccount, useContabilidadUpdateBankAccount } from '../composables/useContabilidadTreasury'
/** Alta / edición de cuenta bancaria: banco, número, CCI, moneda y cuenta contable. */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ initial?: ContabilidadBankAccountDTO | null }>(), { initial: null })

const formId = `contabilidad-banco-${useId()}`
const isEdit = computed(() => !!props.initial)
const create = useContabilidadCreateBankAccount()
const update = useContabilidadUpdateBankAccount()
const saving = computed(() => create.isPending.value || update.isPending.value)

const { data: currencies } = useContabilidadCurrencies()
const currencyOptions = computed(() =>
  (currencies.value?.length ? currencies.value : [{ code: 'PEN', name: 'Soles' }]).map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` })),
)
const { options: ledgerOptions, isLoading: loadingLedger } = useMovementAccountOptions(['104', '106'])

const form = reactive({ code: '', bankName: '', accountNumber: '', cci: '', currency: 'PEN', accountId: '', isActive: true })
const submitted = ref(false)
watch(open, (isOpen) => {
  if (!isOpen) return
  const i = props.initial
  Object.assign(form, {
    code: i?.code ?? '',
    bankName: i?.bankName ?? '',
    accountNumber: i?.accountNumber ?? '',
    cci: i?.cci ?? '',
    currency: i?.currency ?? 'PEN',
    accountId: i?.accountId ?? '',
    isActive: i?.isActive ?? true,
  })
  submitted.value = false
})

const errors = computed(() => ({
  code: form.code.trim() ? '' : 'Indique un código corto.',
  bankName: form.bankName.trim() ? '' : 'Indique el banco.',
  accountNumber: form.accountNumber.trim() ? '' : 'Indique el número de cuenta.',
  cci: form.cci.trim() && !/^\d{20}$/.test(form.cci.replace(/\D/g, '')) ? 'El CCI tiene 20 dígitos.' : '',
  accountId: form.accountId ? '' : 'Seleccione la cuenta contable.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const body = {
    code: form.code.trim(),
    bankName: form.bankName.trim(),
    accountNumber: form.accountNumber.trim(),
    cci: form.cci.replace(/\D/g, '') || null,
    currency: form.currency,
    accountId: form.accountId,
  }
  try {
    if (props.initial) await update.mutateAsync({ id: props.initial.id, body: { ...body, isActive: form.isActive } })
    else await create.mutateAsync(body)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="isEdit ? 'Editar cuenta bancaria' : 'Nueva cuenta bancaria'" size="lg" :persistent="saving">
    <form :id="formId" class="grid grid-cols-1 gap-4 sm:grid-cols-2" novalidate @submit.prevent="submit">
      <FormInput v-model="form.code" label="Código" help="Identificador corto para listas y reportes. Ej.: BCP-USD." maxlength="20" required :error="err('code')" />
      <FormInput v-model="form.bankName" label="Banco" placeholder="BCP, BBVA, Interbank…" required :error="err('bankName')" />
      <FormInput v-model="form.accountNumber" label="Número de cuenta" input-class="font-mono whitespace-nowrap" required :error="err('accountNumber')" />
      <FormInput
        v-model="form.cci"
        label="CCI"
        help="Código de cuenta interbancario (20 dígitos). Opcional; sirve para transferencias de terceros."
        inputmode="numeric"
        maxlength="23"
        input-class="font-mono whitespace-nowrap"
        :error="err('cci')"
      />
      <FormSelect
        v-model="form.currency"
        :options="currencyOptions"
        label="Moneda"
        help="Moneda de la cuenta. Los cobros, pagos y movimientos se registran en esta moneda y se convierten a soles con el TC del día."
        :disabled="isEdit"
        :hint="isEdit ? 'La moneda no se cambia una vez creada la cuenta.' : undefined"
      />
      <FormSelect
        v-model="form.accountId"
        :options="ledgerOptions"
        :loading="loadingLedger"
        label="Cuenta contable"
        help="Cuenta del plan contable que lleva el saldo de este banco (cuentas corrientes o de ahorro del elemento 10)."
        :error="err('accountId')"
      />
      <FormCheckbox
        v-if="isEdit"
        v-model="form.isActive"
        class="sm:col-span-2"
        label="Activa"
        help="Las cuentas inactivas no aparecen al registrar cobros, pagos ni movimientos; su historial se conserva."
      />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="saving" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="saving">{{ isEdit ? 'Guardar' : 'Crear cuenta' }}</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
