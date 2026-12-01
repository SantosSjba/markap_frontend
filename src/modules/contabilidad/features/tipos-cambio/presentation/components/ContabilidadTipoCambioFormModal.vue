<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useContabilidadUpsertExchangeRate } from '../composables/useContabilidadExchangeRates'
import type { ContabilidadExchangeRateDTO, UpsertExchangeRateBody } from '../../domain/exchange-rate.types'
import ContabilidadTipoCambioForm from './ContabilidadTipoCambioForm.vue'

const open = defineModel<boolean>('open', { required: true })
defineProps<{
  rate?: ContabilidadExchangeRateDTO | null
  currencyOptions: { value: string; label: string }[]
  defaultCurrency?: string
}>()

const { canWrite } = useApplicationAccess('contabilidad')
const mutation = useContabilidadUpsertExchangeRate()
const formId = `contabilidad-tc-form-${useId()}`

async function onSubmit(body: UpsertExchangeRateBody) {
  try {
    await mutation.mutateAsync(body)
    open.value = false
  } catch {
    /* mensaje en el composable */
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="rate ? 'Corregir tipo de cambio' : 'Registrar tipo de cambio'" size="xl" persistent>
    <ContabilidadTipoCambioForm
      v-if="open"
      :rate="rate"
      :currency-options="currencyOptions"
      :default-currency="defaultCurrency"
      :form-id="formId"
      :can-write="canWrite"
      :submitting="mutation.isPending.value"
      @submit="onSubmit"
      @cancel="open = false"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton v-if="canWrite" type="submit" :form="formId" variant="primary" icon="lucide:save" :loading="mutation.isPending.value" loading-text="Guardando...">
          Guardar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
