<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useProduccionSupplierDetail, useSupplierMutations } from '../composables/useProduccionPurchases'
import type { CreateSupplierPayload } from '../../domain/purchases.types'
import ProduccionProveedorForm from './ProduccionProveedorForm.vue'
/** ProduccionProveedorFormModal — alta o edición (con `supplierId`) de un proveedor. */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ supplierId?: string | null }>()
const emit = defineEmits<{ saved: [supplier: { id: string }] }>()

const { canWrite } = useApplicationAccess('produccion')
const { create, update } = useSupplierMutations()
const formId = `produccion-proveedor-form-${useId()}`
const editingId = computed(() => (open.value ? (props.supplierId ?? '') : ''))
const { data: detail, isLoading } = useProduccionSupplierDetail(editingId)
const pending = computed(() => create.isPending.value || update.isPending.value)
const ready = computed(() => !props.supplierId || (!!detail.value && detail.value.id === props.supplierId))

async function onSubmit(payload: CreateSupplierPayload) {
  try {
    const saved = props.supplierId
      ? await update.mutateAsync({ id: props.supplierId, payload })
      : await create.mutateAsync(payload)
    emit('saved', { id: saved.id })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="supplierId ? 'Editar proveedor' : 'Nuevo proveedor'" size="xl" persistent>
    <LoadingState v-if="supplierId && isLoading" class="py-10" />
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionProveedorForm
      v-else-if="open && ready"
      variant="modal"
      :form-id="formId"
      :initial="supplierId ? (detail ?? null) : null"
      :submitting="pending"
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
          :loading="pending"
          loading-text="Guardando..."
        >
          {{ supplierId ? 'Guardar cambios' : 'Crear proveedor' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
