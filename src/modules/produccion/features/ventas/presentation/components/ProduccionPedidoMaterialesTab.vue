<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useOrderMutations, useProduccionOrderMaterials } from '../composables/useProduccionSales'
import { isOrderOpen } from '../../domain/order-rules'
import type { ProduccionOrderDetail, ProduccionPurchaseSuggestionResult } from '../../domain/sales.types'
/**
 * ProduccionPedidoMaterialesTab — requerimiento de materiales del pedido (BOM o lista de la OT):
 * necesario / en stock / comprometido en otras OT / faltante, y «Generar órdenes de compra»
 * (borradores agrupados por proveedor por defecto).
 */

const props = defineProps<{ order: ProduccionOrderDetail; canWrite: boolean }>()

const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()
const orderId = computed(() => props.order.id)
const { data, isLoading, isError, error, refetch } = useProduccionOrderMaterials(orderId)
const { purchaseSuggestion } = useOrderMutations()

const qty = (n: number) => new Intl.NumberFormat('es-PE', { maximumFractionDigits: 4 }).format(n)
const shortageCount = computed(() => (data.value?.materials ?? []).filter((m) => m.shortage > 0).length)
const canGenerate = computed(() => props.canWrite && isOrderOpen(props.order.status))

const confirmOpen = ref(false)
const result = ref<ProduccionPurchaseSuggestionResult | null>(null)
const resultOpen = ref(false)
async function generate() {
  try {
    result.value = await purchaseSuggestion.mutateAsync(props.order.id)
    confirmOpen.value = false
    resultOpen.value = true
  } catch {
    void 0
  }
}
const COLUMN_HELP = {
  required: 'Cantidad que requiere el pedido, en la unidad del material. Si ya hay OT, descuenta lo consumido.',
  inStock: 'Lo que hay hoy en el almacén.',
  committed: 'Parte del stock ya reservada por otras órdenes de trabajo activas; no está disponible para este pedido.',
  shortage: 'Necesario − (en stock − comprometido). Es lo que hay que comprar.',
}
const goPurchaseOrder = (id: string) => router.push({ name: 'produccion-compras-orden-detalle', params: { id } })
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-white/90">Requerimiento de materiales</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            <template v-if="data?.source === 'WORK_ORDER'">Según la lista de materiales de la OT (planificado − consumido).</template>
            <template v-else>Según el BOM de los muebles (sin las líneas que salen de stock terminado).</template>
          </p>
        </div>
        <BaseButton
          v-if="canGenerate"
          variant="primary"
          size="sm"
          icon="lucide:shopping-cart"
          class="w-full shrink-0 sm:w-auto"
          :disabled="!shortageCount"
          :title="shortageCount ? undefined : 'No hay faltantes'"
          @click="confirmOpen = true"
        >
          Generar órdenes de compra
        </BaseButton>
      </div>

      <LoadingState v-if="isLoading" class="py-10" />
      <div v-else-if="isError" class="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <p v-else-if="!data?.materials.length" class="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
        Sin materiales del almacén en el BOM de este pedido.
      </p>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th class="px-4 py-2">Material</th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Necesario <HelpTooltip :text="COLUMN_HELP.required" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">En stock <HelpTooltip :text="COLUMN_HELP.inStock" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Comprometido <HelpTooltip :text="COLUMN_HELP.committed" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2 text-right">
                <span class="inline-flex items-center gap-1">Faltante <HelpTooltip :text="COLUMN_HELP.shortage" :size="13" width="w-64" /></span>
              </th>
              <th class="px-4 py-2">Proveedor por defecto</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="m in data.materials" :key="m.materialId">
              <td class="px-4 py-2">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ m.name }}</span>
                <span class="block text-xs text-gray-500">{{ m.code }} · {{ m.unit }}</span>
              </td>
              <td class="whitespace-nowrap px-4 py-2 text-right tabular-nums">{{ qty(m.required) }}</td>
              <td class="whitespace-nowrap px-4 py-2 text-right tabular-nums">{{ qty(m.inStock) }}</td>
              <td class="whitespace-nowrap px-4 py-2 text-right tabular-nums">{{ qty(m.committed) }}</td>
              <td class="whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums" :class="m.shortage > 0 ? 'text-error-600 dark:text-error-500' : 'text-gray-400'">
                {{ qty(m.shortage) }}
              </td>
              <td class="px-4 py-2">
                <span v-if="m.defaultSupplier">{{ m.defaultSupplier.name }}</span>
                <span v-else class="text-xs text-warning-600 dark:text-warning-500">Sin proveedor</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <BaseCard v-if="data?.unlinked.length" padding="sm" class="block">
      <p class="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">Líneas del BOM sin material del almacén</p>
      <p class="mb-3 text-xs text-gray-500 dark:text-gray-400">No se incluyen en las órdenes de compra: vincúlelas a un material en la ficha del mueble.</p>
      <ul class="divide-y divide-gray-100 text-sm dark:divide-gray-800">
        <li v-for="(u, i) in data.unlinked" :key="i" class="flex justify-between gap-3 py-2">
          <span>{{ u.description }}</span>
          <span class="whitespace-nowrap tabular-nums text-gray-600 dark:text-gray-400">{{ qty(u.required) }} {{ u.unit }}</span>
        </li>
      </ul>
    </BaseCard>

    <BaseModal v-model="confirmOpen" title="Generar órdenes de compra" size="sm">
      <div class="space-y-3 text-sm text-gray-600 dark:text-gray-400">
        <p>
          Se creará una orden de compra en borrador por cada proveedor por defecto, con los {{ shortageCount }} materiales faltantes,
          en {{ baseCurrency }} y con el último costo de compra.
        </p>
        <BaseAlert type="warning">Si ya generaste OC antes, se crearán borradores nuevos.</BaseAlert>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="confirmOpen = false">Cancelar</BaseButton>
          <BaseButton variant="primary" icon="lucide:shopping-cart" :loading="purchaseSuggestion.isPending.value" @click="generate">Generar</BaseButton>
        </div>
      </template>
    </BaseModal>

    <BaseModal v-model="resultOpen" title="Órdenes de compra generadas" size="md">
      <div v-if="result" class="space-y-4 text-sm">
        <p v-if="!result.created.length" class="text-gray-500">No se creó ninguna orden de compra.</p>
        <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
          <li v-for="po in result.created" :key="po.purchaseOrderId" class="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <BaseButton variant="link" size="sm" @click="goPurchaseOrder(po.purchaseOrderId)">{{ po.code }}</BaseButton>
              <span class="block text-xs text-gray-500">{{ po.supplierName }} · {{ po.lines.length }} material(es)</span>
            </div>
            <span class="text-right tabular-nums">
              {{ format(po.lines.reduce((s, l) => s + l.quantityOrdered * l.unitPrice, 0), baseCurrency) }}
              <span class="block text-xs text-gray-500 dark:text-gray-400">sin IGV</span>
            </span>
          </li>
        </ul>
        <div v-if="result.withoutSupplier.length" class="rounded-lg bg-warning-50 px-3 py-2 dark:bg-warning-500/15">
          <p class="mb-1 flex items-center gap-1 font-medium text-warning-700 dark:text-warning-400">
            <AppIcon icon="lucide:triangle-alert" :size="14" /> Sin proveedor por defecto (no se generó OC)
          </p>
          <ul class="text-xs text-warning-700 dark:text-warning-400">
            <li v-for="w in result.withoutSupplier" :key="w.materialId">{{ w.name }} — faltan {{ qty(w.shortage) }}</li>
          </ul>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end"><BaseButton variant="primary" @click="resultOpen = false">Listo</BaseButton></div>
      </template>
    </BaseModal>
  </div>
</template>
