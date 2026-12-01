<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip, { type HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import { useProduccionPurchaseOrderDetail, usePurchaseOrderMutations } from '../composables/useProduccionPurchases'
import { useProduccionAllMaterials } from '../../../inventario/presentation/composables/useProduccionInventory'
import { formatQty } from '../../../inventario/presentation/labels'
import { formatDate } from '../labels'
import type { ProduccionPurchaseOrderLine } from '../../domain/purchases.types'

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const { data: order, isLoading, isError } = useProduccionPurchaseOrderDetail(id)
const { update, send, receive, cancel, remove } = usePurchaseOrderMutations()

const isDraft = computed(() => order.value?.status === 'DRAFT')
const canReceive = computed(() => ['SENT', 'PARTIAL'].includes(order.value?.status ?? ''))
const canCancel = computed(() => ['DRAFT', 'SENT'].includes(order.value?.status ?? ''))
const money = (n: number | null | undefined) => format(n, order.value?.currency)

// Pestañas sincronizadas con `?tab=`
const TABS = [
  { id: 'lineas', label: 'Líneas', icon: 'lucide:list' },
  { id: 'recepciones', label: 'Recepciones', icon: 'lucide:package-check' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (t: unknown): t is TabId => TABS.some((x) => x.id === t)
const activeTab = ref<TabId>(isTab(route.query.tab) ? route.query.tab : 'lineas')
watch(activeTab, (tab) => {
  if (route.query.tab !== tab) void router.replace({ query: { ...route.query, tab } })
})
watch(
  () => route.query.tab,
  (t) => {
    if (isTab(t) && t !== activeTab.value) activeTab.value = t
  },
)
/** Recibido por línea (el kardex aún no se filtra por OC: se muestra lo acumulado de cada línea). */
const receivedPercent = (l: ProduccionPurchaseOrderLine) =>
  l.quantityOrdered > 0 ? Math.min(100, Math.round((l.quantityReceived / l.quantityOrdered) * 100)) : 0
const th = 'border-b border-gray-200 px-4 py-2.5 text-theme-xs font-medium uppercase tracking-wide whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400'
const td = 'border-b border-gray-100 px-4 py-3 text-sm dark:border-gray-800'

// Líneas editables mientras la OC es borrador
interface LineDraft {
  key: number
  materialId: string
  quantityOrdered: number | ''
  unitPrice: number | ''
}
let keySeq = 0
const draftLines = ref<LineDraft[]>([])
const snapshot = ref('')
const snap = (l: LineDraft[]) => JSON.stringify(l.map(({ materialId, quantityOrdered, unitPrice }) => ({ materialId, quantityOrdered, unitPrice })))
const dirty = computed(() => snap(draftLines.value) !== snapshot.value)
let loadedFor = ''
watch(
  order,
  (o) => {
    if (!o) return
    if (o.id === loadedFor && dirty.value) return
    loadedFor = o.id
    draftLines.value = o.lines.map((l) => ({
      key: keySeq++,
      materialId: l.materialId,
      quantityOrdered: l.quantityOrdered,
      unitPrice: l.unitPrice,
    }))
    snapshot.value = snap(draftLines.value)
  },
  { immediate: true },
)

const { data: materialsRes } = useProduccionAllMaterials(
  computed(() => ({ isActive: true })),
)
const materialOptions = computed(() =>
  (materialsRes.value?.data ?? []).map((m) => ({ value: m.id, label: `${m.code} · ${m.name}` })),
)
const lineErrors = computed(() =>
  draftLines.value.map((l) => ({
    materialId: l.materialId ? '' : 'Seleccione el material',
    quantityOrdered: l.quantityOrdered === '' || Number(l.quantityOrdered) <= 0 ? 'Cantidad > 0' : '',
    unitPrice: l.unitPrice === '' || Number(l.unitPrice) < 0 ? 'Precio inválido' : '',
  })),
)
const linesValid = computed(
  () => draftLines.value.length > 0 && lineErrors.value.every((e) => !e.materialId && !e.quantityOrdered && !e.unitPrice),
)
const linesSubmitted = ref(false)
const draftSubtotal = computed(() =>
  draftLines.value.reduce((s, l) => s + (Number(l.quantityOrdered) || 0) * (Number(l.unitPrice) || 0), 0),
)
function addLine() {
  draftLines.value.push({ key: keySeq++, materialId: '', quantityOrdered: 1, unitPrice: '' })
}
function removeLine(i: number) {
  if (draftLines.value.length > 1) draftLines.value.splice(i, 1)
}
async function saveLines() {
  linesSubmitted.value = true
  if (!linesValid.value) return
  try {
    await update.mutateAsync({
      id: id.value,
      payload: {
        lines: draftLines.value.map((l) => ({
          materialId: l.materialId,
          quantityOrdered: Number(l.quantityOrdered),
          unitPrice: Number(l.unitPrice),
        })),
      },
    })
    // Lo guardado ya no es un cambio pendiente (el watch de `order` no recarga mientras hay cambios)
    snapshot.value = snap(draftLines.value)
    linesSubmitted.value = false
  } catch {
    void 0
  }
}

// Acciones
async function doSend() {
  if (dirty.value) {
    void markapAlert.toast.warning('Hay cambios sin guardar', 'Guarda las líneas antes de enviar la orden.')
    return
  }
  const ok = await markapAlert.confirm({
    title: '¿Enviar orden al proveedor?',
    text: 'La orden pasará a estado Enviada y ya no podrá editarse.',
    confirmText: 'Enviar',
  })
  if (!ok) return
  try {
    await send.mutateAsync(id.value)
  } catch {
    void 0
  }
}
async function doCancel() {
  const ok = await markapAlert.confirmDanger({ title: '¿Cancelar la orden?', confirmText: 'Cancelar orden' })
  if (!ok) return
  try {
    await cancel.mutateAsync(id.value)
  } catch {
    void 0
  }
}
async function doDelete() {
  const ok = await markapAlert.confirmDanger({ title: '¿Eliminar borrador?', confirmText: 'Eliminar' })
  if (!ok) return
  try {
    await remove.mutateAsync(id.value)
    void router.push(`${PRODUCCION_BASE_PATH}/compras/ordenes`)
  } catch {
    void 0
  }
}

// Recepción
const showReceive = ref(false)
const receiveQtys = reactive<Record<string, number | ''>>({})
const receiveNotes = ref('')
const pendingLines = computed(() => (order.value?.lines ?? []).filter((l) => l.quantityPending > 0))
function openReceive() {
  for (const k of Object.keys(receiveQtys)) delete receiveQtys[k]
  for (const l of pendingLines.value) receiveQtys[l.id] = l.quantityPending
  receiveNotes.value = ''
  showReceive.value = true
}
// `?receive=1` (acción «Recibir» del listado) abre la recepción cuando la orden carga y se conoce
// el permiso de escritura (como `?new=1`)
watch(
  [() => route.query.receive, order, canWrite],
  ([flag, o, write]) => {
    if (flag !== '1' || !o || !write) return
    if (canReceive.value) openReceive()
    const { receive: _r, ...rest } = route.query
    void _r
    void router.replace({ query: rest })
  },
  { immediate: true },
)
function receiveError(l: ProduccionPurchaseOrderLine) {
  const q = receiveQtys[l.id]
  if (q === '' || q === undefined || q === 0) return ''
  if (Number(q) < 0) return 'Cantidad inválida'
  if (Number(q) > l.quantityPending) return `Máximo ${formatQty(l.quantityPending, l.unit)}`
  return ''
}
const receiveLines = computed(() =>
  pendingLines.value
    .filter((l) => Number(receiveQtys[l.id] || 0) > 0)
    .map((l) => ({ lineId: l.id, quantity: Number(receiveQtys[l.id]) })),
)
const receiveValid = computed(() => receiveLines.value.length > 0 && pendingLines.value.every((l) => !receiveError(l)))
async function doReceive() {
  if (!receiveValid.value) return
  try {
    await receive.mutateAsync({
      id: id.value,
      payload: { lines: receiveLines.value, notes: receiveNotes.value.trim() || null },
    })
    showReceive.value = false
  } catch {
    void 0
  }
}

/** Ayuda «?» de cantidades y recepción. */
const RECEIPT_HELP: HelpTooltipItem[] = [
  { term: 'Recepción parcial', text: 'Si llega solo una parte, registre esa cantidad: la orden queda «Recibida parcial» y lo pendiente se recibe después.' },
  { term: 'Recepción total', text: 'Cuando todas las líneas llegan completas, la orden pasa a «Recibida».' },
  { term: 'Costo', text: 'Cada recepción suma stock y recalcula el costo promedio con el precio unitario de la línea, convertido a moneda base.' },
]

const lineColumns = [
  { key: 'material', label: 'Material', align: 'left' as const },
  { key: 'ordered', label: 'Ordenado', align: 'right' as const },
  { key: 'received', label: 'Recibido', align: 'right' as const },
  { key: 'pending', label: 'Pendiente', help: 'Cantidad ordenada que todavía no llega.', align: 'right' as const },
  { key: 'unitPrice', label: 'P. unit.', help: 'Precio por unidad sin IGV, en la moneda de la orden.', align: 'right' as const },
  { key: 'total', label: 'Total', align: 'right' as const },
]
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="order?.code ?? 'Orden de compra'"
      :subtitle="order ? order.supplierName : 'Detalle de la orden'"
      back
      @back="router.push(`${PRODUCCION_BASE_PATH}/compras/ordenes`)"
    >
      <template #badges>
        <ProduccionStatusBadge v-if="order" kind="purchaseOrder" :status="order.status" />
      </template>
      <template #actions>
        <div v-if="order" class="flex flex-wrap gap-2">
          <BaseButton v-if="canWrite && isDraft" variant="primary" :loading="send.isPending.value" @click="doSend">Enviar</BaseButton>
          <BaseButton v-if="canWrite && canReceive" variant="primary" @click="openReceive">Recibir</BaseButton>
          <BaseButton v-if="canWrite && canCancel" variant="outline" :loading="cancel.isPending.value" @click="doCancel">Cancelar orden</BaseButton>
          <BaseButton v-if="canAdmin && isDraft" variant="danger" :loading="remove.isPending.value" @click="doDelete">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" class="py-24" />
    <p v-else-if="isError || !order" class="py-16 text-center text-sm text-gray-500">No se encontró la orden de compra.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Subtotal" :value="money(order.subtotal)" :subtitle="order.currency">
          <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="IGV" :value="money(order.igv)" :subtitle="order.igvEnabled ? `${order.igvPercent} %` : 'No incluye IGV'">
          <template #icon><AppIcon icon="lucide:percent" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Total" :value="money(order.total)" :subtitle="order.currency">
          <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Entrega esperada" :value="formatDate(order.expectedAt)" :subtitle="`Orden ${formatDate(order.orderedAt)}`">
          <template #icon><AppIcon icon="lucide:calendar" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <div v-if="activeTab === 'lineas'" class="space-y-6">
      <BaseCard padding="sm" class="block">
        <dl class="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Proveedor</dt>
            <dd>
              <RouterLink :to="`${PRODUCCION_BASE_PATH}/compras/proveedores/${order.supplierId}`" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400">
                {{ order.supplierName }}
              </RouterLink>
              <span class="block font-mono text-xs text-gray-400">{{ order.supplierRuc }}</span>
            </dd>
          </div>
          <div>
            <dt class="flex items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
              Moneda
              <HelpTooltip v-if="order.exchangeRate" text="El tipo de cambio convierte los precios de esta orden a moneda base al recibir el material." :size="13" width="w-64" />
            </dt>
            <dd class="font-medium text-gray-800 dark:text-white/90">
              {{ order.currency }}
              <span v-if="order.exchangeRate" class="block text-xs font-normal text-gray-500 dark:text-gray-400">
                Tipo de cambio {{ order.exchangeRate }}
              </span>
            </dd>
          </div>
          <div v-if="order.workOrderId">
            <dt class="flex items-center gap-1 text-theme-xs text-gray-500 dark:text-gray-400">
              Orden de trabajo
              <HelpTooltip text="Esta compra está vinculada a una orden de trabajo del taller; el enlace abre esa OT." :size="13" width="w-64" />
            </dt>
            <dd>
              <RouterLink :to="`${PRODUCCION_BASE_PATH}/taller/ordenes/${order.workOrderId}`" class="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400">
                Ver OT de origen
              </RouterLink>
            </dd>
          </div>
          <div v-if="order.notes" class="sm:col-span-2">
            <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Notas</dt>
            <dd class="text-gray-700 dark:text-gray-300">{{ order.notes }}</dd>
          </div>
        </dl>
      </BaseCard>

      <BaseAlert v-if="order.warnings?.length" type="warning" :title="order.warnings.join(' ')" />

      <!-- Borrador: líneas editables -->
      <BaseCard v-if="isDraft && canWrite" padding="none" class="block overflow-hidden">
        <div class="flex items-center justify-between gap-3 border-b border-gray-200 p-4 dark:border-gray-800">
          <h3 class="min-w-0 text-sm font-semibold text-gray-800 dark:text-white/90">Líneas de la orden</h3>
          <BaseButton variant="outline" size="sm" class="shrink-0" @click="addLine">
            <AppIcon icon="lucide:plus" :size="16" class="mr-1" />
            Agregar línea
          </BaseButton>
        </div>
        <div class="space-y-3 p-4">
          <div
            v-for="(line, i) in draftLines"
            :key="line.key"
            class="grid grid-cols-1 items-start gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-12 dark:bg-white/3"
          >
            <FormSelect
              v-model="line.materialId"
              label="Material"
              :options="materialOptions"
              :error="linesSubmitted ? lineErrors[i]?.materialId : ''"
              class="sm:col-span-5"
            />
            <FormInput
              v-model="line.quantityOrdered"
              type="number"
              min="0"
              step="0.0001"
              label="Cantidad"
              help="En la unidad del material (ej. planchas, metros)."
              :error="linesSubmitted ? lineErrors[i]?.quantityOrdered : ''"
              class="sm:col-span-2"
            />
            <FormInput
              v-model="line.unitPrice"
              type="number"
              min="0"
              step="0.01"
              :label="`Precio unit. (${order.currency})`"
              help="Precio por unidad sin IGV. El IGV se suma al total si la orden lo incluye."
              :error="linesSubmitted ? lineErrors[i]?.unitPrice : ''"
              class="sm:col-span-3"
            />
            <div class="flex items-end justify-between gap-2 sm:col-span-2 sm:h-full">
              <span class="pb-2 text-sm font-medium whitespace-nowrap tabular-nums text-gray-800 dark:text-white/90">
                {{ money((Number(line.quantityOrdered) || 0) * (Number(line.unitPrice) || 0)) }}
              </span>
              <IconButton v-if="draftLines.length > 1" icon="lucide:trash-2" label="Quitar línea" danger @click="removeLine(i)" />
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-4 dark:border-gray-800">
          <span class="text-sm text-gray-500 dark:text-gray-400">
            Subtotal estimado: <strong class="text-gray-800 dark:text-white/90">{{ money(draftSubtotal) }}</strong>
          </span>
          <BaseButton variant="primary" class="w-full sm:w-auto" :disabled="!dirty" :loading="update.isPending.value" @click="saveLines">Guardar líneas</BaseButton>
        </div>
      </BaseCard>

      <BaseCard v-else padding="none" class="block overflow-hidden">
        <DataTable :columns="lineColumns" :data="order.lines" empty-text="Sin líneas." row-key="id">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <span class="block text-sm font-medium text-gray-800 dark:text-white/90">{{ (row as ProduccionPurchaseOrderLine).materialName }}</span>
              <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as ProduccionPurchaseOrderLine).materialCode }}</span>
            </td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionPurchaseOrderLine).quantityOrdered, (row as ProduccionPurchaseOrderLine).unit) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionPurchaseOrderLine).quantityReceived, (row as ProduccionPurchaseOrderLine).unit) }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">{{ formatQty((row as ProduccionPurchaseOrderLine).quantityPending, (row as ProduccionPurchaseOrderLine).unit) }}</td>
            <td class="px-4 py-3 text-right text-sm whitespace-nowrap tabular-nums">{{ money((row as ProduccionPurchaseOrderLine).unitPrice) }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">{{ money((row as ProduccionPurchaseOrderLine).lineTotal) }}</td>
          </template>
        </DataTable>
      </BaseCard>
      </div>

      <!-- Recepciones -->
      <div v-else-if="activeTab === 'recepciones'" class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <table class="w-full min-w-max border-collapse">
          <thead class="bg-gray-50 dark:bg-gray-900">
            <tr>
              <th :class="[th, 'text-left']">Material</th>
              <th :class="[th, 'text-right']">Pedido</th>
              <th :class="[th, 'text-right']">Recibido</th>
              <th :class="[th, 'text-right']">Pendiente</th>
              <th :class="[th, 'text-left']">Avance</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in order.lines" :key="l.id">
              <td :class="td">
                <p class="font-medium text-gray-800 dark:text-white/90">{{ l.materialName }}</p>
                <p class="font-mono text-theme-xs text-gray-400">{{ l.materialCode }}</p>
              </td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ formatQty(l.quantityOrdered, l.unit) }}</td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums text-success-600']">{{ formatQty(l.quantityReceived, l.unit) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums', l.quantityPending > 0 ? 'text-warning-600' : 'text-gray-500']">{{ formatQty(l.quantityPending, l.unit) }}</td>
              <td :class="td">
                <div class="flex items-center gap-2">
                  <div class="h-1.5 w-24 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <div class="h-full rounded-full bg-success-500" :style="{ width: `${receivedPercent(l)}%` }" />
                  </div>
                  <span class="text-theme-xs text-gray-500">{{ receivedPercent(l) }} %</span>
                </div>
              </td>
            </tr>
            <tr v-if="!order.lines.length">
              <td colspan="5" class="px-4 py-12 text-center text-sm text-gray-400">Sin líneas.</td>
            </tr>
          </tbody>
        </table>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-4 dark:border-gray-800">
          <span class="inline-flex items-center gap-1.5 text-theme-xs text-gray-500 dark:text-gray-400">
            Cómo funcionan las recepciones
            <HelpTooltip title="Recepciones" :items="RECEIPT_HELP" width="w-80" align="start" />
          </span>
          <BaseButton v-if="canWrite && canReceive" variant="primary" size="sm" icon="lucide:package-check" class="w-full sm:w-auto" @click="openReceive">Registrar recepción</BaseButton>
        </div>
      </div>

      <!-- Documentos -->
      <div v-else class="space-y-3">
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Las órdenes de compra no tienen vínculo propio: aquí se muestran los documentos del proveedor {{ order.supplierName }} (cotizaciones, guías y facturas).
        </p>
        <ProduccionDocumentsTable :fixed="{ supplierId: order.supplierId }" />
      </div>
    </template>

    <BaseModal v-model="showReceive" title="Registrar recepción" size="lg" persistent>
      <div class="space-y-4">
        <p class="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
          Indica la cantidad recibida por línea; deja 0 en lo que no llegó.
          <HelpTooltip title="Recepciones" :items="RECEIPT_HELP" width="w-80" align="end" />
        </p>
        <div v-for="line in pendingLines" :key="line.id" class="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
          <div class="min-w-0 flex-1 sm:pt-6">
            <div class="truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ line.materialName }}</div>
            <div class="text-xs text-gray-500 dark:text-gray-400">Pendiente: {{ formatQty(line.quantityPending, line.unit) }}</div>
          </div>
          <FormInput
            v-model="receiveQtys[line.id]"
            label="Recibir"
            type="number"
            min="0"
            :max="line.quantityPending"
            step="0.0001"
            :error="receiveError(line)"
            class="w-full sm:w-36"
          />
        </div>
        <FormTextarea v-model="receiveNotes" label="Notas de recepción" :rows="2" />
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" @click="showReceive = false">Cancelar</BaseButton>
          <BaseButton variant="primary" :disabled="!receiveValid" :loading="receive.isPending.value" @click="doReceive">Confirmar recepción</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
