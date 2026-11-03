<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import {
  BANK_ACCOUNT_TYPE_OPTIONS,
  COMPANY_ACCOUNT_KIND_OPTIONS,
  OTHER_INSTITUTION_CODES,
  type BankAccountType,
  type CompanyAccount,
  type CompanyAccountKind,
  type CompanyAccountPayload,
  type CompanyAccountsAppSlug,
} from '../../domain/company-account.types'
import {
  useCompanyAccountCatalog,
  useCreateCompanyAccount,
  useUpdateCompanyAccount,
} from '../composables/useCompanyAccounts'
/**
 * Alta y edición de una cuenta de la empresa: cuenta bancaria (banco/caja, número y CCI),
 * billetera digital (Yape, Plin… con su celular) o caja. Las reglas finales las valida el servidor.
 */
const props = defineProps<{
  applicationSlug: CompanyAccountsAppSlug
  /** Cuenta a editar; null para registrar una nueva */
  account: CompanyAccount | null
  /** Tipo preseleccionado al registrar */
  initialKind?: CompanyAccountKind
}>()
const open = defineModel<boolean>({ required: true })

const { data: catalog } = useCompanyAccountCatalog()
const { options: currencyOptions } = useCurrencyCatalog()
const { mutateAsync: createAccount, isPending: creating } = useCreateCompanyAccount(props.applicationSlug)
const { mutateAsync: updateAccount, isPending: updating } = useUpdateCompanyAccount(props.applicationSlug)

const emptyForm = () => ({
  kind: (props.initialKind ?? 'BANK_ACCOUNT') as CompanyAccountKind,
  institutionCode: '',
  institutionName: '',
  accountType: 'SAVINGS' as BankAccountType,
  currency: 'PEN',
  accountNumber: '',
  cci: '',
  holderName: '',
  holderDocument: '',
  alias: '',
  notes: '',
})
const form = ref(emptyForm())
const error = ref('')

watch(open, (isOpen) => {
  if (!isOpen) return
  const a = props.account
  form.value = a
    ? {
        kind: a.kind,
        institutionCode: a.institutionCode,
        institutionName: a.institutionName ?? '',
        accountType: a.accountType ?? 'SAVINGS',
        currency: a.currency,
        accountNumber: a.accountNumber ?? '',
        cci: a.cci ?? '',
        holderName: a.holderName,
        holderDocument: a.holderDocument ?? '',
        alias: a.alias ?? '',
        notes: a.notes ?? '',
      }
    : emptyForm()
  error.value = ''
})

/** Con pagos registrados no se cambia el tipo, la entidad ni la moneda (se crea otra cuenta) */
const locked = computed(() => (props.account?.usageCount ?? 0) > 0)
const isBank = computed(() => form.value.kind === 'BANK_ACCOUNT')
const isWallet = computed(() => form.value.kind === 'DIGITAL_WALLET')
const isOther = computed(() =>
  (OTHER_INSTITUTION_CODES as readonly string[]).includes(form.value.institutionCode),
)

const kindOptions = computed(() =>
  COMPANY_ACCOUNT_KIND_OPTIONS.map((o) => ({ ...o, disabled: locked.value && o.value !== form.value.kind })),
)
const institutionOptions = computed(() =>
  (catalog.value?.institutions ?? [])
    .filter((i) => i.kind === form.value.kind)
    .map((i) => ({ value: i.code, label: i.name })),
)

watch(
  () => form.value.kind,
  (kind, previous) => {
    if (previous === undefined || kind === previous) return
    form.value.institutionCode = kind === 'CASH' ? 'CASH' : ''
    form.value.institutionName = ''
    if (kind === 'DIGITAL_WALLET') form.value.currency = 'PEN'
  },
)

async function submit() {
  const f = form.value
  if (f.kind !== 'CASH' && !f.institutionCode) {
    error.value = isBank.value ? 'Selecciona el banco o caja.' : 'Selecciona la billetera.'
    return
  }
  if (isOther.value && !f.institutionName.trim()) return void (error.value = 'Escribe el nombre de la entidad.')
  if (!f.holderName.trim()) return void (error.value = 'Indica el titular de la cuenta.')
  if (f.kind !== 'CASH' && !f.accountNumber.trim()) {
    error.value = isBank.value ? 'Indica el número de cuenta.' : 'Indica el celular de la billetera.'
    return
  }
  error.value = ''
  const payload: CompanyAccountPayload = {
    kind: f.kind,
    institutionCode: f.kind === 'CASH' ? 'CASH' : f.institutionCode,
    institutionName: isOther.value ? f.institutionName.trim() : null,
    accountType: isBank.value ? f.accountType : null,
    currency: f.currency,
    accountNumber: f.kind === 'CASH' ? null : f.accountNumber.trim(),
    cci: isBank.value ? f.cci.trim() || null : null,
    holderName: f.holderName.trim(),
    holderDocument: f.holderDocument.trim() || null,
    alias: f.alias.trim() || null,
    notes: f.notes.trim() || null,
  }
  try {
    if (props.account) await updateAccount({ id: props.account.id, data: payload })
    else await createAccount(payload)
    open.value = false
  } catch (err) {
    error.value = getApiErrorMessage(err)
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="account ? 'Editar cuenta' : 'Registrar cuenta'" size="lg">
    <form id="company-account-form" class="space-y-5" @submit.prevent="submit">
      <OptionCardGroup v-model="form.kind" label="Tipo" :options="kindOptions" :columns="3" />
      <p v-if="locked" class="text-theme-xs text-gray-500 dark:text-gray-400">
        Esta cuenta ya tiene pagos registrados: puedes editar sus datos, pero no su tipo, entidad ni moneda.
      </p>

      <div class="grid gap-4 sm:grid-cols-2">
        <FormCombobox
          v-if="form.kind !== 'CASH'"
          v-model="form.institutionCode"
          :label="isBank ? 'Banco o caja' : 'Billetera'"
          :options="institutionOptions"
          :placeholder="isBank ? 'Buscar banco o caja...' : 'Buscar billetera...'"
          :disabled="locked"
          required
        />
        <FormInput
          v-if="isOther"
          v-model="form.institutionName"
          label="Nombre de la entidad"
          placeholder="Ej. Caja Del Santa"
          required
        />
        <FormSelect
          v-if="isBank"
          v-model="form.accountType"
          label="Modalidad"
          :options="BANK_ACCOUNT_TYPE_OPTIONS"
          required
        />
        <FormSelect
          v-model="form.currency"
          label="Moneda"
          :options="currencyOptions"
          :disabled="locked"
          required
        />
        <FormInput
          v-if="form.kind !== 'CASH'"
          v-model="form.accountNumber"
          :label="isWallet ? 'Celular' : 'Número de cuenta'"
          :placeholder="isWallet ? '987 654 321' : '191-1234567-0-12'"
          :inputmode="isWallet ? 'tel' : 'numeric'"
          required
        />
        <FormInput
          v-if="isBank"
          v-model="form.cci"
          label="CCI"
          placeholder="20 dígitos"
          hint="Código de cuenta interbancario (opcional)"
          inputmode="numeric"
          maxlength="25"
        />
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <FormInput v-model="form.holderName" label="Titular" placeholder="Ej. Markap Homes S.A.C." required />
        <FormInput v-model="form.holderDocument" label="DNI / RUC del titular" inputmode="numeric" maxlength="20" />
        <FormInput
          v-model="form.alias"
          label="Alias"
          placeholder="Ej. Cuenta principal soles"
          hint="Nombre corto para reconocerla al registrar pagos"
          class="sm:col-span-2"
        />
      </div>
      <FormTextarea v-model="form.notes" label="Notas" :rows="2" />

      <p v-if="error" class="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-500 dark:bg-error-500/15 dark:text-error-400">
        {{ error }}
      </p>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" @click="open = false">Cancelar</BaseButton>
        <BaseButton type="submit" form="company-account-form" variant="primary" icon="lucide:save" :loading="creating || updating">
          Guardar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
