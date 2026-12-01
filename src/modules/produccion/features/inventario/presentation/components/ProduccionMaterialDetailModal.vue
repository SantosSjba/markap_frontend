<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { formatDateTime } from '@shared/utils/formatters'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionMaterialSuppliers, useProduccionMovementsList } from '../composables/useProduccionInventory'
import { formatQty, MOVEMENT_TYPE_LABELS } from '../labels'
import type { ProduccionMaterial, ProduccionStockMovement } from '../../domain/inventory.types'
import ProduccionMovementOrigin from './ProduccionMovementOrigin.vue'
/** Detalle de un material en modal: resumen de stock/costos, proveedor habitual y kardex propio. */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ material: ProduccionMaterial | null }>()

const { format } = useProduccionMoney()
// Proveedores del material (el habitual primero), desde `/produccion-materials/:id/suppliers`
const { data: suppliersRes } = useProduccionMaterialSuppliers(computed(() => props.material?.id))
const suppliers = computed(() => suppliersRes.value ?? [])

// El padre monta este modal con v-if solo mientras está abierto, así el kardex se consulta bajo demanda
const { data: movementsRes, isLoading } = useProduccionMovementsList(
  computed(() => ({ page: 1, limit: 50, materialId: props.material?.id })),
)
const rows = computed(() => movementsRes.value?.data ?? [])
const lowOrNegative = computed(
  () => !!props.material && (props.material.available < 0 || props.material.available < props.material.minStockQty),
)

const columns = [
  { key: 'createdAt', label: 'Fecha', align: 'left' as const },
  { key: 'movementType', label: 'Tipo', align: 'left' as const },
  { key: 'quantity', label: 'Cantidad', align: 'left' as const },
  { key: 'balanceAfter', label: 'Saldo', align: 'left' as const },
  { key: 'origin', label: 'Origen', help: 'Qué generó el movimiento: una compra, una OT, un ajuste o un registro manual.', align: 'left' as const },
]
</script>

<template>
  <BaseModal v-model="open" :title="material ? `${material.code} — ${material.name}` : 'Material'" size="xl">
    <div v-if="material" class="space-y-5">
      <div class="flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Badge :variant="material.isActive ? 'success' : 'neutral'">{{ material.isActive ? 'Activo' : 'Inactivo' }}</Badge>
        <span>{{ material.category }} · {{ material.unit }}</span>
        <span v-if="material.legacyCode" class="font-mono text-xs">Cód. anterior {{ material.legacyCode }}</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Stock" :value="formatQty(material.currentStock, material.unit)" />
        <StatsCard
          compact
          title="Comprometido"
          help="Lo que las OT en curso todavía necesitan y no han consumido."
          :value="formatQty(material.committed, material.unit)"
          :subtitle="material.committed > 0 ? 'en OT pendientes' : undefined"
        />
        <StatsCard
          compact
          title="Disponible"
          help="Stock menos comprometido. Se marca en rojo si es negativo o está bajo el mínimo."
          :value="formatQty(material.available, material.unit)"
          :class="lowOrNegative ? 'ring-1 ring-error-400/60' : ''"
          :subtitle="`mínimo ${formatQty(material.minStockQty, material.unit)}`"
        />
        <StatsCard
          compact
          title="Costo promedio"
          help="Costo por unidad promediado entre las compras recibidas. El valor es stock × costo promedio."
          :value="format(material.avgUnitCost)"
          :subtitle="`valor ${format(material.currentStock * material.avgUnitCost)}`"
        />
      </div>

      <div class="grid gap-3 text-sm sm:grid-cols-2">
        <div class="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <div class="text-theme-xs text-gray-500 dark:text-gray-400">Proveedores</div>
          <ul v-if="suppliers.length" class="mt-0.5 space-y-0.5">
            <li v-for="s in suppliers" :key="s.supplierId" class="flex flex-wrap items-center gap-1.5">
              <RouterLink
                :to="`${PRODUCCION_BASE_PATH}/compras/proveedores/${s.supplierId}`"
                class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
              >
                {{ s.supplierName }}
              </RouterLink>
              <Badge v-if="s.isDefault" variant="primary">Habitual</Badge>
              <span v-if="s.supplierSku" class="font-mono text-xs text-gray-500 dark:text-gray-400">{{ s.supplierSku }}</span>
            </li>
          </ul>
          <span v-else class="text-gray-500 dark:text-gray-400">Sin proveedores vinculados</span>
        </div>
        <div class="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
          <div class="text-theme-xs text-gray-500 dark:text-gray-400">Última compra</div>
          <span v-if="material.lastPurchaseAt" class="font-medium text-gray-800 dark:text-white/90">
            {{ format(material.lastPurchaseCost) }} · {{ formatDateTime(material.lastPurchaseAt) }}
          </span>
          <span v-else class="text-gray-500 dark:text-gray-400">Sin compras recibidas</span>
        </div>
      </div>

      <div>
        <h3 class="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Kardex
          <HelpTooltip text="Historial de entradas, salidas y ajustes de este material (últimos 50). «Saldo» es el stock que quedó después de cada uno." :size="13" width="w-72" />
        </h3>
        <div class="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <DataTable :columns="columns" :data="rows" :loading="isLoading" empty-text="Sin movimientos." row-key="id">
            <template #row="{ row }">
              <td class="px-4 py-2 text-sm whitespace-nowrap">{{ formatDateTime((row as ProduccionStockMovement).createdAt) }}</td>
              <td class="px-4 py-2 text-sm">{{ MOVEMENT_TYPE_LABELS[(row as ProduccionStockMovement).movementType] }}</td>
              <td class="px-4 py-2 text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionStockMovement).quantity, material.unit) }}</td>
              <td class="px-4 py-2 text-sm font-medium whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionStockMovement).balanceAfter, material.unit) }}</td>
              <td class="px-4 py-2"><ProduccionMovementOrigin :movement="row as ProduccionStockMovement" /></td>
            </template>
          </DataTable>
        </div>
      </div>
    </div>
  </BaseModal>
</template>
