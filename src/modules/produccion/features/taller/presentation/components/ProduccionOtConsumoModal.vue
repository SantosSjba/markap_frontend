<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionConsumptionProposal, useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import {
  consumptionDraftsFromProposal,
  consumptionItems,
  consumptionQtyError,
  exceedsAvailable,
  type ConsumptionDraft,
} from '../../domain/work-order-rules'
import type { ProduccionWorkOrderMaterialLine } from '../../domain/work-orders.types'
import { formatQty } from '../labels'
/**
 * ProduccionOtConsumoModal — «Proponer consumo»: precarga planificado − consumido por línea
 * (editable, con el disponible a la vista). Las líneas sin material del almacén no se consumen.
 * Confirmar registra salidas al costo promedio; el backend permite stock negativo con advertencia.
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  workOrderId: string
  /** Líneas de la OT: solo para mostrar el código del material (dos materiales pueden llamarse igual). */
  materialLines?: Pick<ProduccionWorkOrderMaterialLine, 'id' | 'materialCode'>[]
}>()
const codeByLine = computed(() => new Map((props.materialLines ?? []).map((l) => [l.id, l.materialCode])))

const id = computed(() => props.workOrderId)
const { data: proposal, isFetching, isError, error, refetch } = useProduccionConsumptionProposal(id, open)
const { consume } = useWorkOrderMutations()

const drafts = ref<ConsumptionDraft[]>([])
const notes = ref('')
const submitted = ref(false)
watch(
  proposal,
  (p) => {
    if (!p) return
    drafts.value = consumptionDraftsFromProposal(p.lines)
  },
  { immediate: true },
)
watch(open, (v) => {
  if (!v) return
  notes.value = ''
  submitted.value = false
  drafts.value = proposal.value ? consumptionDraftsFromProposal(proposal.value.lines) : []
  // Siempre fresca: el refetch puede devolver el mismo objeto (sin disparar el watch de arriba)
  void refetch().then((r) => {
    if (r.data) drafts.value = consumptionDraftsFromProposal(r.data.lines)
  })
})

const items = computed(() => consumptionItems(drafts.value))
const hasErrors = computed(() => drafts.value.some((d) => consumptionQtyError(d)))
const negativeCount = computed(() => drafts.value.filter(exceedsAvailable).length)
const unlinkedCount = computed(() => drafts.value.filter((d) => d.notConsumable).length)
const COLUMN_HELP = {
  planned: 'Cantidad calculada para toda la OT.',
  consumed: 'Lo que ya salió del almacén para esta OT (descontando devoluciones).',
  available: 'Stock del almacén menos lo reservado por otras OT abiertas. En naranja si lo que va a consumir es mayor.',
  quantity: 'Cantidad que sale ahora del almacén. Se valoriza al costo promedio del material. Déjelo vacío para no consumir.',
}
const err = (d: ConsumptionDraft) => (submitted.value ? consumptionQtyError(d) : '')

function fillAll() {
  for (const d of drafts.value) {
    if (d.notConsumable) continue
    const pending = Math.max(0, Math.round((d.plannedQty - d.consumedQty) * 10000) / 10000)
    d.quantity = pending > 0 ? String(pending) : ''
  }
}
function clearAll() {
  for (const d of drafts.value) d.quantity = ''
}

async function submit() {
  submitted.value = true
  if (hasErrors.value || !items.value.length) return
  try {
    const r = await consume.mutateAsync({
      id: props.workOrderId,
      payload: { items: items.value, notes: notes.value.trim() || null },
    })
    open.value = false
    if (r.warnings.length) {
      void markapAlert.warning(r.warnings.join(' · '), `Consumo registrado (${r.consumptions.length}) con advertencias`)
    } else {
      void markapAlert.toast.success('Consumo registrado', `${r.consumptions.length} material(es)`)
    }
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Consumir materiales" size="xl" persistent>
    <LoadingState v-if="isFetching && !drafts.length" class="py-10" />
    <div v-else-if="isError" class="flex flex-col items-center gap-3 py-10 text-center">
      <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </div>
    <form v-else id="produccion-ot-consumo-form" class="space-y-4" novalidate @submit.prevent="submit">
      <BaseAlert v-if="proposal && !proposal.canConsume" type="warning">
        Solo se consume con la OT en proceso.
      </BaseAlert>
      <div class="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
        <span class="inline-flex items-center gap-1">
          Se propone lo pendiente (planificado − consumido). Ajuste o deje vacío para no consumir.
          <HelpTooltip
            :size="14"
            width="w-72"
            text="Consumir descuenta el material del almacén y lo suma al costo real de la OT. Si sobra, use «Devolver materiales»."
          />
        </span>
        <div class="ml-auto flex flex-wrap gap-2">
          <BaseButton variant="ghost" size="sm" type="button" @click="fillAll">Todo lo pendiente</BaseButton>
          <BaseButton variant="ghost" size="sm" type="button" @click="clearAll">Vaciar</BaseButton>
        </div>
      </div>
      <div class="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
        <table class="min-w-full text-sm">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr class="text-left text-xs font-medium text-gray-500 dark:text-gray-400">
              <th class="px-3 py-2">Material</th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Planificado <HelpTooltip :text="COLUMN_HELP.planned" :size="13" width="w-64" /></span>
              </th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Consumido <HelpTooltip :text="COLUMN_HELP.consumed" :size="13" width="w-64" /></span>
              </th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Disponible <HelpTooltip :text="COLUMN_HELP.available" :size="13" width="w-64" /></span>
              </th>
              <th class="w-36 px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1 whitespace-nowrap">A consumir <HelpTooltip :text="COLUMN_HELP.quantity" :size="13" width="w-64" align="end" /></span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="d in drafts" :key="d.materialLineId" :class="d.notConsumable ? 'bg-gray-50/60 dark:bg-white/2' : ''">
              <td class="px-3 py-2">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ d.description }}</span>
                <span class="block text-xs text-gray-500">
                  <template v-if="codeByLine.get(d.materialLineId)">{{ codeByLine.get(d.materialLineId) }} · </template>{{ d.unit }}
                </span>
                <span v-if="d.notConsumable" class="mt-0.5 inline-flex items-center gap-1 text-xs text-warning-600 dark:text-warning-500">
                  <AppIcon icon="lucide:link-2-off" :size="12" /> Sin material del almacén: no se consume
                </span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ formatQty(d.plannedQty) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ formatQty(d.consumedQty) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums" :class="exceedsAvailable(d) ? 'font-medium text-warning-600 dark:text-warning-500' : ''">
                {{ formatQty(d.available) }}
              </td>
              <td class="min-w-28 px-3 py-2">
                <input
                  v-model="d.quantity"
                  type="text"
                  inputmode="decimal"
                  :disabled="d.notConsumable"
                  :aria-label="`Cantidad a consumir de ${d.description}`"
                  class="h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-right text-sm tabular-nums shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-white/90"
                  :class="err(d) ? 'border-error-500' : ''"
                />
                <span v-if="err(d)" class="mt-0.5 block text-right text-xs text-error-500">{{ err(d) }}</span>
              </td>
            </tr>
            <tr v-if="!drafts.length">
              <td colspan="5" class="px-3 py-8 text-center text-gray-400">La OT no tiene líneas de materiales.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <BaseAlert v-if="negativeCount" type="warning">
        {{ negativeCount }} material(es) quedarían con stock negativo (se saca más de lo que hay en el almacén). Se puede registrar igual; quedará la advertencia en el kardex. Luego regularice con una compra o un ajuste.
      </BaseAlert>
      <p v-if="unlinkedCount" class="text-xs text-gray-500 dark:text-gray-400">
        {{ unlinkedCount }} línea(s) sin material del almacén: vincúlelas a un material para poder consumirlas.
      </p>
      <p v-if="submitted && !items.length" class="text-sm text-error-500">Indique al menos una cantidad mayor a 0.</p>
      <FormTextarea v-model="notes" label="Notas" :rows="2" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          type="submit"
          form="produccion-ot-consumo-form"
          variant="primary"
          icon="lucide:package-minus"
          :disabled="!proposal?.canConsume"
          :loading="consume.isPending.value"
        >
          Confirmar consumo ({{ items.length }})
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
