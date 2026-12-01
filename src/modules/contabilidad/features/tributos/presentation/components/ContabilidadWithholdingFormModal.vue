<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import type { WithholdingDirection, WithholdingKind, WithholdingSubmitPayload } from '../../domain/taxes.types'
import { WITHHOLDING_KIND_META } from '../labels'
import {
  useContabilidadCreateDetraccion,
  useContabilidadCreatePerception,
  useContabilidadCreateRetention,
} from '../composables/useContabilidadTaxes'
import ContabilidadWithholdingForm from './ContabilidadWithholdingForm.vue'

/** Alta de detracción / retención / percepción en modal (hoja inferior en móvil). */
const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    kind: WithholdingKind
    periodId: string
    defaultDate: string
    defaultDirection?: WithholdingDirection
  }>(),
  { defaultDirection: 'PRACTICED' },
)

const { canWrite } = useApplicationAccess('contabilidad')
const formId = `contabilidad-withholding-form-${useId()}`
const meta = computed(() => WITHHOLDING_KIND_META[props.kind])
const createDetraccion = useContabilidadCreateDetraccion()
const createRetention = useContabilidadCreateRetention()
const createPerception = useContabilidadCreatePerception()
const pending = computed(
  () => createDetraccion.isPending.value || createRetention.isPending.value || createPerception.isPending.value,
)

async function onSubmit(payload: WithholdingSubmitPayload) {
  try {
    if (payload.kind === 'DETRACCION') await createDetraccion.mutateAsync(payload.body)
    else if (payload.kind === 'RETENCION') await createRetention.mutateAsync(payload.body)
    else await createPerception.mutateAsync(payload.body)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="meta.newLabel" size="xl" persistent>
    <ContabilidadWithholdingForm
      v-if="open"
      :kind="kind"
      :form-id="formId"
      :period-id="periodId"
      :default-date="defaultDate"
      :default-direction="defaultDirection"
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
          loading-text="Registrando..."
        >
          Registrar {{ meta.singular }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
