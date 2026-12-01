<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import { canReturnMaterials, parseQty, returnableMaterials, returnQtyError } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail } from '../../domain/work-orders.types'
import { formatQty } from '../labels'
/**
 * ProduccionOtDevolucionModal — devuelve al almacén material consumido por la OT (en proceso o cancelada).
 * Tope por material = neto consumido; entra al costo promedio de las salidas de esta OT.
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ workOrder: ProduccionWorkOrderDetail }>()
const { returnMaterials } = useWorkOrderMutations()

const materials = computed(() => returnableMaterials(props.workOrder.consumptions))
const qty = ref<Record<string, string>>({})
const notes = ref('')
const submitted = ref(false)
watch(
  open,
  (v) => {
    if (!v) return
    qty.value = Object.fromEntries(materials.value.map((m) => [m.materialId, '']))
    notes.value = ''
    submitted.value = false
  },
  { immediate: true },
)

const allowed = computed(() => canReturnMaterials(props.workOrder.status))
const errorOf = (id: string, max: number) => returnQtyError(qty.value[id] ?? '', max)
const items = computed(() =>
  materials.value.flatMap((m) => {
    const n = parseQty(qty.value[m.materialId] ?? '')
    return n != null && n > 0 ? [{ materialId: m.materialId, quantity: Math.round(n * 10000) / 10000 }] : []
  }),
)
const hasErrors = computed(() => materials.value.some((m) => errorOf(m.materialId, m.netQty)))
const returnAll = () => {
  qty.value = Object.fromEntries(materials.value.map((m) => [m.materialId, String(m.netQty)]))
}

async function submit() {
  submitted.value = true
  if (hasErrors.value || !items.value.length || !allowed.value) return
  try {
    await returnMaterials.mutateAsync({ id: props.workOrder.id, payload: { items: items.value, notes: notes.value.trim() || null } })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Devolver materiales" size="lg" persistent>
    <form id="produccion-ot-devolucion-form" class="space-y-4" novalidate @submit.prevent="submit">
      <BaseAlert v-if="!allowed" type="warning">Solo se devuelve con la OT en proceso o cancelada.</BaseAlert>
      <p v-if="!materials.length" class="py-6 text-center text-sm text-gray-500">No hay material consumido para devolver.</p>
      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span class="inline-flex items-center gap-1">
            Material que sobró y vuelve al almacén.
            <HelpTooltip
              :size="14"
              width="w-72"
              text="Ingresa al almacén al costo promedio de las salidas de esta OT y resta ese monto del costo real de materiales."
            />
          </span>
          <BaseButton variant="ghost" size="sm" type="button" @click="returnAll">Devolver todo</BaseButton>
        </div>
        <div class="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
          <table class="min-w-full text-sm">
            <thead class="bg-gray-50 dark:bg-gray-900">
              <tr class="text-left text-xs font-medium text-gray-500 dark:text-gray-400">
                <th class="px-3 py-2">Material</th>
                <th class="px-3 py-2 text-right">
                  <span class="inline-flex items-center gap-1 whitespace-nowrap">
                    Consumido neto
                    <HelpTooltip :size="13" width="w-64" text="Lo consumido por esta OT menos lo ya devuelto. Es lo máximo que se puede devolver." />
                  </span>
                </th>
                <th class="w-36 px-3 py-2 text-right">A devolver</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
              <tr v-for="mat in materials" :key="mat.materialId">
                <td class="px-3 py-2">
                  <span class="font-medium text-gray-800 dark:text-white/90">{{ mat.materialName }}</span>
                  <span class="block text-xs text-gray-500">{{ mat.materialCode }} · {{ mat.unit }}</span>
                </td>
                <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ formatQty(mat.netQty) }}</td>
                <td class="min-w-28 px-3 py-2">
                  <input
                    v-model="qty[mat.materialId]"
                    type="text"
                    inputmode="decimal"
                    :aria-label="`Cantidad a devolver de ${mat.materialName}`"
                    class="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-right text-sm tabular-nums shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:text-white/90"
                    :class="errorOf(mat.materialId, mat.netQty) ? 'border-error-500' : ''"
                  />
                  <span v-if="errorOf(mat.materialId, mat.netQty)" class="mt-0.5 block text-right text-xs text-error-500">
                    {{ errorOf(mat.materialId, mat.netQty) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="submitted && !items.length" class="text-sm text-error-500">Indique al menos una cantidad mayor a 0.</p>
        <FormTextarea v-model="notes" label="Notas" :rows="2" />
      </template>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          type="submit"
          form="produccion-ot-devolucion-form"
          variant="primary"
          icon="lucide:undo-2"
          :disabled="!allowed || !materials.length"
          :loading="returnMaterials.isPending.value"
        >
          Devolver
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
