<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useOrderMutations } from '../composables/useProduccionSales'
import type { OrderHeaderPayload, ProduccionOrderDetail } from '../../domain/sales.types'
import ProduccionPedidoForm from './ProduccionPedidoForm.vue'
/** ProduccionPedidoFormModal — crea un pedido directo (PENDING, sin líneas) y emite `created`. */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ defaultClientId?: string | null }>(), { defaultClientId: null })
const emit = defineEmits<{ created: [order: ProduccionOrderDetail] }>()

const { canWrite } = useApplicationAccess('produccion')
const { create } = useOrderMutations()
const formId = `produccion-pedido-form-${useId()}`

async function onSubmit(payload: OrderHeaderPayload) {
  try {
    const created = await create.mutateAsync(payload)
    void markapAlert.toast.success(`Pedido ${created.code} creado`)
    emit('created', created)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nuevo pedido" size="lg" persistent>
    <ProduccionPedidoForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      :default-client-id="props.defaultClientId"
      :can-write="canWrite"
      @submit="onSubmit"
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
          :loading="create.isPending.value"
          loading-text="Creando..."
        >
          Crear y agregar líneas
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
