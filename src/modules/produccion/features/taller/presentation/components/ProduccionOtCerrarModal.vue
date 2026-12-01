<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import { defaultProducedQty, deviationClass, formatPercentSigned, parseQty, pendingStagesCount } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail } from '../../domain/work-orders.types'
import { formatQty } from '../labels'
/**
 * ProduccionOtCerrarModal — confirma el cierre mostrando el resumen de costos. Exige etapas completas
 * (el backend responde 409 si no). En OT de stock pide la cantidad producida (por defecto Σ cantidades).
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ workOrder: ProduccionWorkOrderDetail }>()
const { format } = useProduccionMoney()
const { close } = useWorkOrderMutations()

const wo = computed(() => props.workOrder)
const s = computed(() => wo.value.costSummary)
const pending = computed(() => pendingStagesCount(wo.value.stages))
const isStock = computed(() => wo.value.kind === 'STOCK')
const produced = ref('')
const submitted = ref(false)
watch(
  open,
  (v) => {
    if (!v) return
    produced.value = String(defaultProducedQty(wo.value.lines))
    submitted.value = false
  },
  { immediate: true },
)
const producedQty = computed(() => parseQty(produced.value))
const producedError = computed(() =>
  isStock.value && !(producedQty.value != null && producedQty.value > 0) ? 'Ingrese una cantidad mayor a 0' : '',
)

const rows = computed(() => [
  { label: 'Materiales', est: s.value.estimated.materials, act: s.value.actual.materials, dev: s.value.deviation.materials },
  { label: 'Mano de obra', est: s.value.estimated.labor, act: s.value.actual.labor, dev: s.value.deviation.labor },
  { label: 'Gastos', est: s.value.estimated.extras, act: s.value.actual.extras, dev: s.value.deviation.extras },
])

async function confirm() {
  submitted.value = true
  if (producedError.value || pending.value > 0) return
  try {
    const r = await close.mutateAsync({
      id: wo.value.id,
      producedQty: isStock.value ? Math.round(producedQty.value! * 10000) / 10000 : undefined,
    })
    open.value = false
    if (r.finishedStock) {
      void markapAlert.success(
        `Ingresaron ${formatQty(r.finishedStock.producedQty)} und a stock terminado (ahora ${formatQty(r.finishedStock.qtyAfter)}). Costo real unitario ${format(r.finishedStock.unitActualCost)}; promedio ${format(r.finishedStock.avgCostAfter)}.`,
        `OT ${r.workOrder.code} cerrada`,
      )
    } else {
      void markapAlert.toast.success(`OT ${r.workOrder.code} cerrada`, r.workOrder.orderCode ? `Pedido ${r.workOrder.orderCode} listo para entregar` : undefined)
    }
  } catch (e) {
    void markapAlert.error(getApiErrorMessage(e), 'No se pudo cerrar la OT')
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="`Cerrar ${wo.code}`" size="lg" persistent>
    <div class="space-y-4">
      <BaseAlert v-if="pending > 0" type="error">
        Completa todas las etapas antes de cerrar ({{ pending }} pendiente(s)).
      </BaseAlert>
      <p class="text-sm text-gray-600 dark:text-gray-400">
        La OT pasa a Terminada; ya no se podrán registrar consumos, horas ni gastos.
        <template v-if="wo.kind === 'ORDER' && wo.orderCode"> El pedido {{ wo.orderCode }} pasa a Listo.</template>
      </p>
      <div class="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800">
        <table class="min-w-full text-sm">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr class="text-xs font-medium text-gray-500 dark:text-gray-400">
              <th class="px-3 py-2 text-left">Rubro</th>
              <th class="px-3 py-2 text-right">Estimado</th>
              <th class="px-3 py-2 text-right">Real</th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">
                  Desviación
                  <HelpTooltip :size="13" width="w-64" align="end" text="Real − estimado. En rojo, costó más de lo previsto; en verde, menos." />
                </span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="r in rows" :key="r.label">
              <td class="px-3 py-2">{{ r.label }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ format(r.est) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ format(r.act) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums" :class="deviationClass(r.dev)">{{ format(r.dev) }}</td>
            </tr>
            <tr class="font-semibold">
              <td class="px-3 py-2">Total ({{ s.baseCurrency }})</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ format(s.estimated.total) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">{{ format(s.actual.total) }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums" :class="deviationClass(s.deviation.total)">
                {{ format(s.deviation.total) }} · {{ formatPercentSigned(s.deviationPercent) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="isStock" class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormInput
          v-model="produced"
          type="text"
          inputmode="decimal"
          label="Cantidad producida"
          required
          hint="Ingresa al stock terminado del mueble"
          help="Unidades terminadas que entran al almacén. El costo real de la OT se divide entre ellas para obtener el costo unitario."
          :error="submitted ? producedError : ''"
        />
      </div>
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Volver</BaseButton>
        <BaseButton variant="primary" icon="lucide:flag" :disabled="pending > 0" :loading="close.isPending.value" @click="confirm">
          Cerrar OT
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
