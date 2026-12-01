<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useMaterialMutations } from '../composables/useProduccionInventory'
import type { CreateMaterialPayload, ProduccionMaterial } from '../../domain/inventory.types'
import ProduccionMaterialForm from './ProduccionMaterialForm.vue'
/** ProduccionMaterialFormModal — alta y edición de un material en modal. */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ material?: ProduccionMaterial | null }>()
const emit = defineEmits<{ saved: [] }>()

const { canWrite } = useApplicationAccess('produccion')
const { create, update } = useMaterialMutations()
const formId = `produccion-material-form-${useId()}`

const pending = () => create.isPending.value || update.isPending.value

async function onSubmit(payload: CreateMaterialPayload) {
  try {
    if (props.material) {
      const { code: _code, ...rest } = payload
      void _code
      await update.mutateAsync({ id: props.material.id, payload: rest })
    } else {
      await create.mutateAsync(payload)
    }
    emit('saved')
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="material ? 'Editar material' : 'Nuevo material'" size="xl" persistent>
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionMaterialForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      :initial="material ?? null"
      :submitting="pending()"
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
          :loading="pending()"
          loading-text="Guardando..."
        >
          {{ material ? 'Guardar cambios' : 'Crear material' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
