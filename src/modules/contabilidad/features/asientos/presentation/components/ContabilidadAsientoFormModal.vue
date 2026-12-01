<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { useContabilidadCreateJournal, useContabilidadPostJournal } from '../composables/useContabilidadJournal'
import type { ContabilidadJournalEntryDetailDTO, CreateContabilidadJournalBody } from '../../domain/journal.types'
import ContabilidadAsientoForm from './ContabilidadAsientoForm.vue'

/**
 * ContabilidadAsientoFormModal — registro rápido de un asiento sin salir del libro diario.
 * En móvil se muestra como hoja inferior (BaseModal). Emite `saved` con el asiento guardado.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [entry: ContabilidadJournalEntryDetailDTO] }>()

const { canWrite } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const createMutation = useContabilidadCreateJournal()
const postMutation = useContabilidadPostJournal()
const formId = `contabilidad-asiento-modal-${useId()}`
const formRef = ref<InstanceType<typeof ContabilidadAsientoForm> | null>(null)
const submitting = computed(() => createMutation.isPending.value || postMutation.isPending.value)

async function onSubmit({ body, post }: { body: CreateContabilidadJournalBody; post: boolean }) {
  try {
    const saved = await createMutation.mutateAsync(body)
    if (post) await postMutation.mutateAsync(saved.id).catch(() => undefined)
    emit('saved', saved)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nuevo asiento" size="xl" persistent>
    <ContabilidadAsientoForm
      v-if="open"
      ref="formRef"
      variant="modal"
      :form-id="formId"
      :period="activePeriod"
      :submitting="submitting"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="open = false"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton v-if="canWrite" variant="outline" type="button" icon="lucide:save" :disabled="submitting" @click="formRef?.submit(false)">
          Guardar borrador
        </BaseButton>
        <BaseButton
          v-if="canWrite"
          type="submit"
          :form="formId"
          variant="primary"
          icon="lucide:check"
          :loading="submitting"
          loading-text="Guardando..."
        >
          Publicar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
