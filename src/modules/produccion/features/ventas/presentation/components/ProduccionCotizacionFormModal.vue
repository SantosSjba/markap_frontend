<script setup lang="ts">
import { useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useQuotationMutations } from '../composables/useProduccionSales'
import type { ProduccionQuotationDetail, QuotationHeaderPayload } from '../../domain/sales.types'
import ProduccionCotizacionForm from './ProduccionCotizacionForm.vue'
/** ProduccionCotizacionFormModal — crea la cabecera (borrador sin líneas) y emite `created` para abrir la ficha. */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ defaultClientId?: string | null }>(), { defaultClientId: null })
const emit = defineEmits<{ created: [quotation: ProduccionQuotationDetail] }>()

const { canWrite } = useApplicationAccess('produccion')
const { create } = useQuotationMutations()
const formId = `produccion-cotizacion-form-${useId()}`

async function onSubmit(payload: QuotationHeaderPayload) {
  try {
    const created = await create.mutateAsync(payload)
    void markapAlert.toast.success(`Cotización ${created.code} creada`)
    emit('created', created)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nueva cotización" size="lg" persistent>
    <!-- v-if: el formulario se reinicia cada vez que se abre el modal -->
    <ProduccionCotizacionForm
      v-if="open"
      variant="modal"
      :form-id="formId"
      :default-client-id="props.defaultClientId"
      submit-label="Crear cotización"
      :submitting="create.isPending.value"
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
          :loading="create.isPending.value"
          loading-text="Creando..."
        >
          Crear y agregar líneas
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
