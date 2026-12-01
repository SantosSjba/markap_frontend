<script setup lang="ts">
import { ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { useContabilidadAnnulInventoryMovement } from '../composables/useContabilidadInventory'
import type { ContabilidadInventoryMovementDTO } from '../../domain/inventory.types'
import { ANNUL_HELP } from '../../domain/inventory-labels'
import { formatQuantity } from '../../domain/inventory-format'
import { formatShortDate } from '@shared/utils/formatters'
/** Anulación de un movimiento con motivo (revierte su asiento). */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ movement: ContabilidadInventoryMovementDTO | null }>()

const reason = ref('')
const error = ref('')
const annul = useContabilidadAnnulInventoryMovement()
watch(open, (v) => {
  if (v) {
    reason.value = ''
    error.value = ''
  }
})

async function submit() {
  if (!props.movement) return
  if (reason.value.trim().length < 5) {
    error.value = 'Indique el motivo (mínimo 5 caracteres)'
    return
  }
  try {
    await annul.mutateAsync({ id: props.movement.id, reason: reason.value.trim() })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Anular movimiento" size="md">
    <div v-if="movement" class="space-y-4">
      <div class="rounded-xl border border-gray-200 p-3 text-sm dark:border-gray-800">
        <p class="font-medium text-gray-800 dark:text-white/90">
          {{ movement.reasonLabel }} · {{ movement.itemCode }} {{ movement.itemDescription }}
        </p>
        <p class="text-gray-500 dark:text-gray-400">
          {{ formatShortDate(movement.movementDate) }} · {{ movement.direction === 'IN' ? 'Entrada' : 'Salida' }} de
          {{ formatQuantity(movement.quantity) }}
        </p>
      </div>
      <p class="text-theme-xs text-gray-500 dark:text-gray-400">{{ ANNUL_HELP }}</p>
      <FormTextarea
        v-model="reason"
        label="Motivo de la anulación"
        help="Queda registrado en el movimiento y en la glosa del asiento de reversión."
        :rows="3"
        :error="error"
        required
      />
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="danger" icon="lucide:ban" :loading="annul.isPending.value" @click="submit">Anular movimiento</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
