<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import {
  useContabilidadCreateJournalTemplate,
  useContabilidadUpdateJournalTemplate,
} from '../composables/useContabilidadJournalTemplates'
import type { ContabilidadJournalTemplateDTO, CreateJournalTemplateBody } from '../../domain/journal-template.types'
import ContabilidadPlantillaForm from './ContabilidadPlantillaForm.vue'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  template?: ContabilidadJournalTemplateDTO | null
  accountOptions: { value: string; label: string }[]
  costCenterOptions: { value: string; label: string }[]
}>()

const { canWrite } = useApplicationAccess('contabilidad')
const createMutation = useContabilidadCreateJournalTemplate()
const updateMutation = useContabilidadUpdateJournalTemplate()
const pending = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formId = `contabilidad-plantilla-form-${useId()}`

async function onSubmit(body: CreateJournalTemplateBody) {
  try {
    if (props.template) await updateMutation.mutateAsync({ id: props.template.id, body })
    else await createMutation.mutateAsync(body)
    open.value = false
  } catch {
    /* mensaje en el composable */
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="template ? 'Editar plantilla' : 'Nueva plantilla'" size="xl" persistent>
    <ContabilidadPlantillaForm
      v-if="open"
      :template="template"
      :account-options="accountOptions"
      :cost-center-options="costCenterOptions"
      :form-id="formId"
      :can-write="canWrite"
      :submitting="pending"
      @submit="onSubmit"
      @cancel="open = false"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton v-if="canWrite" type="submit" :form="formId" variant="primary" icon="lucide:save" :loading="pending" loading-text="Guardando...">
          {{ template ? 'Guardar cambios' : 'Registrar' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
