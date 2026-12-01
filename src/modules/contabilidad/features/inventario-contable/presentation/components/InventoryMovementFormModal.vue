<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useContabilidadCreateInventoryMovement } from '../composables/useContabilidadInventory'
import type { ContabilidadInventoryItemDTO, CreateInventoryMovementBody } from '../../domain/inventory.types'
import InventoryMovementForm from './InventoryMovementForm.vue'
/** Registro de movimiento en modal (hoja inferior en móvil); el asiento se genera al guardar. */

const open = defineModel<boolean>('open', { required: true })
defineProps<{ items: ContabilidadInventoryItemDTO[]; defaultDate: string; initialItemId?: string }>()

const { canWrite } = useApplicationAccess('contabilidad')
const createMutation = useContabilidadCreateInventoryMovement()
const formId = `inventory-movement-form-${useId()}`

async function onSubmit(body: CreateInventoryMovementBody) {
  try {
    await createMutation.mutateAsync(body)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Registrar movimiento" size="lg" persistent>
    <InventoryMovementForm
      v-if="open"
      :items="items"
      :form-id="formId"
      :default-date="defaultDate"
      :initial-item-id="initialItemId"
      @submit="onSubmit"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          v-if="canWrite"
          type="submit"
          :form="formId"
          icon="lucide:save"
          :loading="createMutation.isPending.value"
          loading-text="Registrando..."
        >
          Registrar movimiento
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
