<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import type { CreateStockWorkOrderPayload } from '../../domain/work-orders.types'
import ProduccionOtForm from './ProduccionOtForm.vue'
/** ProduccionOtFormModal — alta de una OT de stock (las OT de pedido se generan desde el pedido). */

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [workOrder: { id: string; code: string }] }>()

const { canWrite } = useApplicationAccess('produccion')
const { createStock } = useWorkOrderMutations()
const formId = `produccion-ot-form-${useId()}`

async function onCreate(payload: CreateStockWorkOrderPayload) {
  try {
    const d = await createStock.mutateAsync(payload)
    emit('created', { id: d.id, code: d.code })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nueva OT de stock" size="xl" persistent>
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionOtForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      :submitting="createStock.isPending.value"
      :can-write="canWrite"
      @create="onCreate"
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
          :loading="createStock.isPending.value"
          loading-text="Guardando..."
        >
          Crear OT
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
