<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import { fmtDate } from '../../../tributos/presentation/format'
import { cpeSendDeadline } from '../../../facturacion-electronica/domain/cpe.rules'
import { useContabilidadSendDailySummary } from '../../../facturacion-electronica/presentation/composables/useContabilidadCpe'

/** Resumen diario: agrupa las boletas de una fecha y las envía (hasta el 7.º día). */
const open = defineModel<boolean>('open', { required: true })
const issueDate = ref('')
const submitted = ref(false)
const send = useContabilidadSendDailySummary()
const today = toCalendarDateString()

watch(open, (v) => {
  if (!v) return
  issueDate.value = today
  submitted.value = false
})
const deadline = computed(() => (issueDate.value ? cpeSendDeadline('RESUMEN_DIARIO', issueDate.value) : null))
const late = computed(() => Boolean(deadline.value && today > deadline.value))

async function onConfirm() {
  submitted.value = true
  if (!issueDate.value) return
  try {
    await send.mutateAsync(issueDate.value)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Enviar resumen diario de boletas" size="md">
    <div class="space-y-4">
      <FormInput
        v-model="issueDate"
        type="date"
        label="Fecha de emisión de las boletas"
        required
        :max="today"
        :error="submitted && !issueDate ? 'Ingrese la fecha' : ''"
        help="Se incluyen todas las boletas (y sus notas) emitidas ese día que aún no se informaron."
      />
      <BaseAlert v-if="deadline" :type="late ? 'error' : 'info'">
        Plazo: hasta el {{ fmtDate(deadline) }} (7.º día desde la emisión).
        <template v-if="late"> El plazo venció: SUNAT puede rechazar el resumen o aplicar sanción.</template>
      </BaseAlert>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:send" :loading="send.isPending.value" loading-text="Enviando..." @click="onConfirm">Enviar resumen</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
