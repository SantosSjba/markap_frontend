<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import {
  useContabilidadCreateInventoryItem,
  useContabilidadUpdateInventoryItem,
} from '../composables/useContabilidadInventory'
import type { ContabilidadInventoryItemDTO, CreateInventoryItemBody } from '../../domain/inventory.types'
import InventoryItemForm from './InventoryItemForm.vue'
/** Alta y edición del ítem en modal (hoja inferior en móvil). */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ item?: ContabilidadInventoryItemDTO | null }>()

const { canWrite } = useApplicationAccess('contabilidad')
const createMutation = useContabilidadCreateInventoryItem()
const updateMutation = useContabilidadUpdateInventoryItem()
const formId = `inventory-item-form-${useId()}`
const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)

async function onSubmit(body: CreateInventoryItemBody) {
  try {
    if (props.item) {
      const { code: _code, ...rest } = body
      void _code
      await updateMutation.mutateAsync({
        id: props.item.id,
        body: props.item.hasMovements ? { ...rest, accountId: undefined, costMethod: undefined } : rest,
      })
    } else {
      await createMutation.mutateAsync(body)
    }
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="item ? `Editar ${item.code}` : 'Nuevo ítem de inventario'" size="lg" persistent>
    <InventoryItemForm v-if="open" :key="item?.id ?? 'new'" :initial="item" :form-id="formId" @submit="onSubmit" />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton v-if="canWrite" type="submit" :form="formId" icon="lucide:save" :loading="saving" loading-text="Guardando...">
          {{ item ? 'Guardar cambios' : 'Registrar ítem' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
