<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import type { CompanyAccountsAppSlug } from '../../domain/company-account.types'
import { useCompanyAccounts } from '../composables/useCompanyAccounts'
/**
 * Selector de la cuenta de la empresa de un pago. Ofrece las cuentas activas en la moneda
 * del pago (caja/efectivo admite cualquiera); si no hay, enlaza a Configuración.
 */
const props = withDefaults(
  defineProps<{
    applicationSlug: CompanyAccountsAppSlug
    /** Moneda del pago */
    currency: string
    label?: string
    error?: string
    required?: boolean
    disabled?: boolean
  }>(),
  { label: 'Cuenta de la empresa', error: undefined, required: true, disabled: false },
)
const model = defineModel<string | null>({ default: null })

const { data: accounts, isPending } = useCompanyAccounts(props.applicationSlug)
const options = computed(() =>
  (accounts.value ?? [])
    .filter((a) => a.kind === 'CASH' || a.currency === props.currency)
    .map((a) => ({ value: a.id, label: a.label })),
)
const configPath = computed(() => `/${props.applicationSlug}/configuracion?tab=cuentas`)
</script>

<template>
  <div>
    <FormSelect
      :model-value="model"
      :label="label"
      :options="options"
      :error="error"
      :required="required"
      :disabled="disabled || !options.length"
      :loading="isPending"
      :placeholder="options.length ? 'Seleccionar cuenta...' : 'Sin cuentas registradas'"
      @update:model-value="(v: string | number | null) => (model = v === null ? null : String(v))"
    />
    <p v-if="!isPending && !options.length" class="mt-1.5 text-theme-xs text-gray-500 dark:text-gray-400">
      No hay cuentas activas en {{ currency }}.
      <RouterLink :to="configPath" class="font-medium text-brand-500 hover:underline dark:text-brand-400">
        Regístrala en Configuración
      </RouterLink>
    </p>
  </div>
</template>
