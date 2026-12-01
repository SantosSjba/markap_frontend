<script setup lang="ts">
import { ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useContabilidadReverseJournal } from '../composables/useContabilidadJournal'
import type { ContabilidadJournalEntryDetailDTO } from '../../domain/journal.types'
import { ASIENTO_HELP, entryNumberLabel } from '../labels'

/** Revertir un asiento publicado: fecha propia y motivo. Muestra el mensaje del backend si no se permite. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ entry: ContabilidadJournalEntryDetailDTO }>()
const emit = defineEmits<{ reversed: [entry: ContabilidadJournalEntryDetailDTO] }>()

const reverse = useContabilidadReverseJournal()
const reversalDate = ref(toCalendarDateString())
const reason = ref('')
const serverError = ref<string | null>(null)

watch(open, (value) => {
  if (!value) return
  reversalDate.value = toCalendarDateString()
  reason.value = ''
  serverError.value = null
})

async function confirm() {
  serverError.value = null
  try {
    const result = await reverse.mutateAsync({
      id: props.entry.id,
      body: { reversalDate: reversalDate.value || null, reason: reason.value.trim() || null },
    })
    emit('reversed', result)
    open.value = false
  } catch (error) {
    serverError.value = getApiErrorMessage(error)
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Revertir asiento" size="md">
    <div class="space-y-4">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        Se registrará un asiento espejo de <strong>{{ entryNumberLabel(entry) }}</strong> con Debe y Haber invertidos.
        El asiento original quedará como revertido.
      </p>
      <FormInput v-model="reversalDate" type="date" label="Fecha de la reversión" :help="ASIENTO_HELP.reverseDate" required />
      <FormTextarea
        v-model="reason"
        label="Motivo"
        :help="ASIENTO_HELP.reverseReason"
        placeholder="Ej. Importe registrado por error"
        :rows="3"
      />
      <BaseAlert v-if="serverError" type="error" title="No se pudo revertir">{{ serverError }}</BaseAlert>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="danger" icon="lucide:undo-2" :loading="reverse.isPending.value" @click="confirm">
          Revertir
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
