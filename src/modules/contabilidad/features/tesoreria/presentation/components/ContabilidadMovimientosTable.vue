<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatMoney } from '../../../../domain/currency'
import { formatDocDate } from '../../../../domain/document-rules'
import ContabilidadCancelDocumentModal from '../../../../presentation/components/ContabilidadCancelDocumentModal.vue'
import type { CancelDocumentBody } from '../../../../domain/document.types'
import {
  TREASURY_MOVEMENT_TYPE_LABELS,
  TREASURY_ORIGIN_TYPE_LABELS,
  type ContabilidadTreasuryMovementDTO,
} from '../../domain/treasury.types'
import { accountAmount, isInflow, movementAccountLabel, movementCancelMode } from '../../domain/treasury-rules'
import {
  useContabilidadCancelTreasuryMovement,
  useContabilidadCancelTreasuryTransfer,
} from '../composables/useContabilidadTreasury'
/**
 * Tabla de movimientos de caja/banco con origen, estado y anulación: manuales aquí,
 * transferencias (ambos lados) aquí; cobros, pagos y tributos desde su documento.
 * Slot `toolbar` pasa al DataTable.
 */

const props = withDefaults(
  defineProps<{
    rows: ContabilidadTreasuryMovementDTO[]
    loading?: boolean
    emptyText?: string
    originLabels?: Record<string, string>
    showAccount?: boolean
  }>(),
  { loading: false, emptyText: 'Sin movimientos.', originLabels: () => ({}), showAccount: true },
)

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')
const labels = computed(() => ({ ...TREASURY_ORIGIN_TYPE_LABELS, ...props.originLabels }))

const columns = computed(() => [
  { key: 'movementDate', label: 'Fecha', sortable: true, sortAccessor: (r: unknown) => (r as ContabilidadTreasuryMovementDTO).movementDate },
  { key: 'description', label: 'Glosa' },
  { key: 'origin', label: 'Origen', help: 'Qué generó el movimiento: manual, transferencia, cobro de cliente, pago a proveedor o tributo. Solo los manuales y las transferencias se anulan aquí.' },
  ...(props.showAccount ? [{ key: 'account', label: 'Caja / banco' }] : []),
  { key: 'amount', label: 'Importe', align: 'right' as const, help: 'En la moneda de la caja o cuenta; debajo, su equivalente en soles cuando es moneda extranjera.' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' as const },
])
const data = computed(() => props.rows)
const asRow = (r: unknown) => r as ContabilidadTreasuryMovementDTO

const cancelTarget = ref<ContabilidadTreasuryMovementDTO | null>(null)
const cancelOpen = ref(false)
const cancelMovement = useContabilidadCancelTreasuryMovement()
const cancelTransfer = useContabilidadCancelTreasuryTransfer()
const isTransferTarget = computed(() => !!cancelTarget.value && movementCancelMode(cancelTarget.value) === 'TRANSFER')

async function onCancel(body: CancelDocumentBody) {
  const t = cancelTarget.value
  if (!t) return
  try {
    if (movementCancelMode(t) === 'TRANSFER') await cancelTransfer.mutateAsync({ transferGroupId: t.transferGroupId!, body })
    else await cancelMovement.mutateAsync({ id: t.id, body })
    cancelOpen.value = false
  } catch {
    void 0
  }
}

function actions(m: ContabilidadTreasuryMovementDTO): ActionItem[] {
  const items: ActionItem[] = []
  if (m.journalEntryId) {
    items.push({
      label: 'Ver asiento',
      icon: 'lucide:book-open',
      onClick: () => void router.push({ name: 'contabilidad-asiento-detalle', params: { id: m.journalEntryId! } }),
    })
  }
  const mode = movementCancelMode(m)
  if (!canWrite.value) return items
  if (mode === 'MOVEMENT' || mode === 'TRANSFER') {
    items.push({
      label: mode === 'TRANSFER' ? 'Anular transferencia' : 'Anular',
      icon: 'lucide:circle-x',
      danger: true,
      separator: items.length > 0,
      onClick: () => {
        cancelTarget.value = m
        cancelOpen.value = true
      },
    })
  } else if (mode === 'DOCUMENT') {
    items.push({
      label: '¿Cómo anular?',
      icon: 'lucide:info',
      separator: items.length > 0,
      onClick: () =>
        void markapAlert.toast.info(
          'Se anula desde su documento',
          `Este movimiento lo generó un «${labels.value[m.originType ?? ''] ?? 'documento'}». Anule el cobro, pago o tributo y el movimiento se anula con él.`,
        ),
    })
  }
  return items
}
</script>

<template>
  <div>
    <DataTable :columns="columns" :data="data" :loading="loading" :empty-text="emptyText" row-key="id">
      <template v-if="$slots.toolbar" #toolbar><slot name="toolbar" /></template>
      <template #row="{ row }">
        <td class="whitespace-nowrap px-4 py-3 text-sm">{{ formatDocDate(asRow(row).movementDate) }}</td>
        <td class="px-4 py-3 text-sm">
          <div class="text-gray-800 dark:text-white/90">{{ asRow(row).description }}</div>
          <div class="text-xs text-gray-500">{{ TREASURY_MOVEMENT_TYPE_LABELS[asRow(row).movementType] ?? asRow(row).movementType }}</div>
          <div v-if="asRow(row).status === 'CANCELLED' && asRow(row).cancelReason" class="text-xs text-error-500">Anulado: {{ asRow(row).cancelReason }}</div>
        </td>
        <td class="px-4 py-3 text-sm whitespace-nowrap">{{ labels[asRow(row).originType ?? 'MANUAL'] ?? asRow(row).originType }}</td>
        <td v-if="showAccount" class="px-4 py-3 text-sm whitespace-nowrap">{{ movementAccountLabel(asRow(row)) }}</td>
        <td
          class="whitespace-nowrap px-4 py-3 text-right text-sm font-medium tabular-nums"
          :class="asRow(row).status === 'CANCELLED' ? 'text-gray-400 line-through' : isInflow(asRow(row).movementType) ? 'text-success-600' : 'text-error-600'"
        >
          {{ isInflow(asRow(row).movementType) ? '+' : '−' }} {{ formatMoney(accountAmount(asRow(row)), asRow(row).currencyCode) }}
          <span v-if="asRow(row).currencyCode !== 'PEN'" class="block text-xs font-normal text-gray-500">
            {{ formatMoney(asRow(row).amount, 'PEN') }} · TC {{ asRow(row).exchangeRate ?? '—' }}
          </span>
        </td>
        <td class="px-4 py-3">
          <Badge :variant="asRow(row).status === 'CANCELLED' ? 'error' : asRow(row).reconciledAt ? 'success' : 'neutral'">
            {{ asRow(row).status === 'CANCELLED' ? 'Anulado' : asRow(row).reconciledAt ? 'Conciliado' : 'Vigente' }}
          </Badge>
        </td>
        <td class="px-4 py-3 text-right">
          <ActionsDropdown v-if="actions(asRow(row)).length" :items="actions(asRow(row))" />
        </td>
      </template>
    </DataTable>

    <ContabilidadCancelDocumentModal
      v-model:open="cancelOpen"
      :title="isTransferTarget ? 'Anular transferencia' : 'Anular movimiento'"
      :document-label="cancelTarget ? `${formatDocDate(cancelTarget.movementDate)} · ${cancelTarget.description}` : ''"
      :consequence="isTransferTarget ? 'Se anulan los dos lados de la transferencia (salida e ingreso) y se revierte su asiento.' : 'Se revierte su asiento y el movimiento queda «Anulado»; el saldo de la caja o cuenta se recalcula.'"
      :loading="cancelMovement.isPending.value || cancelTransfer.isPending.value"
      @confirm="onCancel"
    />
  </div>
</template>
