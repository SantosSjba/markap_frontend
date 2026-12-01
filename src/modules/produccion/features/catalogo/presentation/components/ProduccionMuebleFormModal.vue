<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useCreateProduccionCatalogItem } from '../composables/useProduccionCatalog'
import type { CreateProduccionFurniturePayload } from '../../domain/catalog.types'
import ProduccionMuebleForm from './ProduccionMuebleForm.vue'
/** ProduccionMuebleFormModal — alta rápida de un mueble; emite `created` con su id para abrir la ficha (BOM y costeo). */

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [furniture: { id: string; code: string }] }>()

const { canWrite } = useApplicationAccess('produccion')
const createMutation = useCreateProduccionCatalogItem()
const formId = `produccion-mueble-form-${useId()}`

async function onSubmit(payload: CreateProduccionFurniturePayload) {
  try {
    const created = await createMutation.mutateAsync(payload)
    emit('created', { id: created.id, code: created.code })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nuevo mueble" size="xl" persistent>
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionMuebleForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      submit-label="Crear mueble"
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
          Crear mueble
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
