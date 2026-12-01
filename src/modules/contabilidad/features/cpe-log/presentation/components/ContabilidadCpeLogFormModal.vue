<script setup lang="ts">
import { reactive, ref, useId, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { CPE_DOCUMENT_KIND_OPTIONS, CPE_SUNAT_STATUS_OPTIONS } from '../../domain/cpe-log.types'
import { useContabilidadCreateCpeLog } from '../composables/useContabilidadCpeLog'

/** Registro manual de un comprobante emitido fuera de MARKAP (p. ej. en el portal de SUNAT). */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ periodId: string | undefined }>()

const formId = `cpe-log-form-${useId()}`
const create = useContabilidadCreateCpeLog()
const form = reactive({ documentKind: 'FACTURA', documentRef: '', sunatStatus: 'REGISTERED', cdrReference: '', notes: '' })
const submitted = ref(false)
watch(open, (v) => {
  if (!v) return
  Object.assign(form, { documentKind: 'FACTURA', documentRef: '', sunatStatus: 'REGISTERED', cdrReference: '', notes: '' })
  submitted.value = false
})
const kindOptions = CPE_DOCUMENT_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label }))
const statusOptions = CPE_SUNAT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label }))

async function onSubmit() {
  submitted.value = true
  if (!form.documentRef.trim()) return
  try {
    await create.mutateAsync({
      periodId: props.periodId ?? null,
      documentKind: form.documentKind,
      documentRef: form.documentRef.trim(),
      sunatStatus: form.sunatStatus,
      cdrReference: form.cdrReference.trim() || null,
      notes: form.notes.trim() || null,
    })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Registrar comprobante manualmente" size="lg">
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="onSubmit">
      <FormSectionCard title="Comprobante" subtitle="Emitido fuera de MARKAP">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect v-model="form.documentKind" :options="kindOptions" label="Tipo" />
          <FormInput
            v-model="form.documentRef"
            label="Serie y número"
            required
            placeholder="F001-00000123"
            :error="submitted && !form.documentRef.trim() ? 'Ingrese la serie y el número' : ''"
          />
          <FormSelect
            v-model="form.sunatStatus"
            :options="statusOptions"
            label="Estado"
            help="Estado informado por SUNAT u OSE (consulte la validez del comprobante en SUNAT si tiene dudas)."
          />
          <FormInput v-model="form.cdrReference" label="Constancia (CDR)" help="Número o código de la constancia de recepción, si la tiene." />
        </div>
      </FormSectionCard>
      <FormTextarea v-model="form.notes" label="Notas" :rows="2" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton type="submit" :form="formId" variant="primary" icon="lucide:save" :loading="create.isPending.value" loading-text="Guardando...">
          Registrar
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
