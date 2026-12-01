<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useCreateProduccionClient } from '../composables/useClients'
import type { ProduccionClientFormPayload } from '../../domain/client.types'
import ProduccionClienteForm from './ProduccionClienteForm.vue'
/**
 * ProduccionClienteFormModal — alta rápida de un cliente sin salir del formulario actual
 * (ej. cabecera de cotización o pedido). Emite `created` con el cliente nuevo para seleccionarlo.
 */

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [client: { id: string; fullName: string }] }>()

const { canWrite } = useApplicationAccess('produccion')
const createMutation = useCreateProduccionClient()
const formId = `produccion-cliente-form-${useId()}`

async function onSubmit(payload: ProduccionClientFormPayload) {
  try {
    const data = await createMutation.mutateAsync(payload)
    emit('created', { id: data.id, fullName: payload.fullName })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nuevo cliente" size="xl" persistent>
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionClienteForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      submit-label="Registrar"
      :submitting="createMutation.isPending.value"
      :can-write="canWrite"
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
          :loading="createMutation.isPending.value"
          loading-text="Guardando..."
        >
          Registrar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
