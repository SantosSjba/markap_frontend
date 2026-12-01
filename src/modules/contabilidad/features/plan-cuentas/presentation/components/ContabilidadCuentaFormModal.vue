<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import {
  useContabilidadCreateAccount,
  useContabilidadUpdateAccount,
} from '../composables/useContabilidadAccounts'
import type {
  ContabilidadAccountDTO,
  CreateContabilidadAccountBody,
  UpdateContabilidadAccountBody,
} from '../../domain/account.types'
import ContabilidadCuentaForm from './ContabilidadCuentaForm.vue'
/** ContabilidadCuentaFormModal — alta de subcuenta o edición de cuenta en hoja/modal. */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  mode: 'create' | 'edit'
  account?: ContabilidadAccountDTO | null
  parent?: ContabilidadAccountDTO | null
  destinationOptions: { value: string; label: string }[]
}>()
const emit = defineEmits<{ saved: [account: ContabilidadAccountDTO] }>()

const { canWrite } = useApplicationAccess('contabilidad')
const createMutation = useContabilidadCreateAccount()
const updateMutation = useContabilidadUpdateAccount()
const formId = `contabilidad-cuenta-form-${useId()}`
const pending = computed(() => createMutation.isPending.value || updateMutation.isPending.value)

async function onSubmit(payload: { create?: CreateContabilidadAccountBody; update?: UpdateContabilidadAccountBody }) {
  try {
    if (payload.create) {
      emit('saved', await createMutation.mutateAsync(payload.create))
    } else if (payload.update && props.account) {
      emit('saved', await updateMutation.mutateAsync({ id: props.account.id, body: payload.update }))
    }
    open.value = false
  } catch {
    /* el composable muestra el mensaje del backend */
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="mode === 'create' ? 'Nueva subcuenta' : 'Editar cuenta'" size="xl" persistent>
    <ContabilidadCuentaForm
      v-if="open"
      :mode="mode"
      :account="account"
      :parent="parent"
      :destination-options="destinationOptions"
      :form-id="formId"
      :can-write="canWrite"
      :submitting="pending"
      @submit="onSubmit"
      @cancel="open = false"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          v-if="canWrite"
          type="submit"
          :form="formId"
          variant="primary"
          icon="lucide:save"
          :loading="pending"
          loading-text="Guardando..."
        >
          {{ mode === 'create' ? 'Crear cuenta' : 'Guardar cambios' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
