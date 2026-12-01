<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import type { CurrencyCode } from '@shared/utils/money'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { computeDocumentTotals } from '../../../../domain/produccion-pricing'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionCatalogDetail } from '../../../catalogo/presentation/composables/useProduccionCatalog'
import { useOrderMutations } from '../composables/useProduccionSales'
import { catalogPrefillPrice, parsePriceInput } from '../../domain/quotation-rules'
import type { ProduccionOrderDetail, ProduccionOrderLine } from '../../domain/sales.types'
import ProduccionLineaMedidaModal from './ProduccionLineaMedidaModal.vue'
import { useProduccionActiveCatalog } from '../../../../presentation/composables/useProduccionEntityOptions'
/**
 * ProduccionPedidoLineas — líneas del pedido con totales.
 * En PENDING se agregan (catálogo, a medida, desde stock terminado) y se editan en la tabla
 * (se guarda al salir del campo; si falla vuelve al valor anterior). Después de confirmar
 * la tabla es de solo lectura y muestra lo entregado, programado y pendiente por línea.
 */

const props = defineProps<{ order: ProduccionOrderDetail; editable: boolean }>()

const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()
const { updateLine, deleteLine, addLine, update } = useOrderMutations()

const o = computed(() => props.order)
const cur = computed<CurrencyCode>(() => o.value.currency)
const lines = computed(() => [...o.value.lines].sort((a, b) => a.sortOrder - b.sortOrder))
const showDelivery = computed(() => o.value.status !== 'PENDING')

interface RowDraft {
  description: string
  quantity: number | ''
  unitPrice: string
  discountPercent: number | ''
}
const drafts = reactive<Record<string, RowDraft>>({})
const editingId = ref<string | null>(null)
const toDraft = (l: ProduccionOrderLine): RowDraft => ({
  description: l.description,
  quantity: l.quantity,
  unitPrice: String(l.unitPrice),
  discountPercent: l.discountPercent ?? '',
})
watch(
  lines,
  (ls) => {
    const ids = new Set(ls.map((l) => l.id))
    for (const id of Object.keys(drafts)) if (!ids.has(id)) delete drafts[id]
    for (const l of ls) if (l.id !== editingId.value) drafts[l.id] = toDraft(l)
  },
  { immediate: true },
)

const num = (v: number | '' | null | undefined) => (v === '' || v == null ? 0 : Number(v))
const liveLines = computed(() =>
  lines.value.map((l) => {
    const d = drafts[l.id] ?? toDraft(l)
    return {
      ...l,
      quantity: num(d.quantity),
      unitPrice: parsePriceInput(d.unitPrice) ?? 0,
      discountPercent: num(d.discountPercent),
      draft: d,
      server: l,
    }
  }),
)
const liveSubtotal = (l: { quantity: number; unitPrice: number; discountPercent: number }) =>
  Math.round(l.quantity * l.unitPrice * (1 - l.discountPercent / 100) * 100) / 100

const discountDraft = ref<number | ''>(o.value.discountAmount)
watch(
  () => o.value.discountAmount,
  (v) => (discountDraft.value = v),
)
const totals = computed(() =>
  computeDocumentTotals({
    lines: liveLines.value,
    discountAmount: num(discountDraft.value),
    igvEnabled: o.value.igvEnabled,
    igvPercent: o.value.igvPercent,
    depositPercent: o.value.depositPercent,
  }),
)

async function commitDiscount() {
  const v = num(discountDraft.value)
  if (v === o.value.discountAmount) return
  if (v < 0) {
    discountDraft.value = o.value.discountAmount
    void markapAlert.toast.error('El descuento no puede ser negativo')
    return
  }
  try {
    await update.mutateAsync({ id: o.value.id, payload: { discountAmount: v } })
  } catch {
    discountDraft.value = o.value.discountAmount
  }
}
async function toggleIgv(v: boolean) {
  try {
    await update.mutateAsync({ id: o.value.id, payload: { igvEnabled: v } })
  } catch {
    void 0
  }
}

function rowError(d: RowDraft): string {
  if (!d.description.trim()) return 'La descripción no puede quedar vacía'
  if (d.quantity === '' || Number(d.quantity) <= 0) return 'La cantidad debe ser mayor que 0'
  const price = parsePriceInput(d.unitPrice)
  if (price == null || price < 0) return 'Ingrese un precio válido'
  const disc = num(d.discountPercent)
  if (disc < 0 || disc > 100) return 'El descuento debe estar entre 0 y 100'
  return ''
}

async function commitLine(line: ProduccionOrderLine) {
  editingId.value = null
  const d = drafts[line.id]
  if (!d) return
  const error = rowError(d)
  if (error) {
    drafts[line.id] = toDraft(line)
    void markapAlert.toast.error('No se guardó la línea', error)
    return
  }
  const payload: Record<string, unknown> = {}
  if (d.description.trim() !== line.description) payload.description = d.description.trim()
  if (num(d.quantity) !== line.quantity) payload.quantity = num(d.quantity)
  const price = parsePriceInput(d.unitPrice)!
  if (price !== line.unitPrice) payload.unitPrice = price
  const disc = d.discountPercent === '' ? null : Number(d.discountPercent)
  if ((disc ?? 0) !== (line.discountPercent ?? 0)) payload.discountPercent = disc
  if (!Object.keys(payload).length) return
  try {
    await updateLine.mutateAsync({ id: o.value.id, lineId: line.id, payload })
  } catch (e) {
    drafts[line.id] = toDraft(line)
    void markapAlert.toast.error('No se guardó la línea', getApiErrorMessage(e))
  }
}

async function toggleFromStock(line: ProduccionOrderLine, v: boolean) {
  try {
    await updateLine.mutateAsync({ id: o.value.id, lineId: line.id, payload: { fromStock: v } })
  } catch (e) {
    void markapAlert.toast.error('No se guardó la línea', getApiErrorMessage(e))
  }
}

async function removeLine(line: ProduccionOrderLine) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Quitar línea?',
    text:
      line.kind === 'CUSTOM'
        ? `${line.description}. También se borra su ficha a medida si nadie más la usa.`
        : line.description,
    confirmText: 'Quitar',
  })
  if (!ok) return
  try {
    await deleteLine.mutateAsync({ id: o.value.id, lineId: line.id })
  } catch {
    void 0
  }
}

const COLUMN_HELP = computed(() => ({
  unitPrice: `Precio por unidad en ${cur.value}, antes del descuento de la línea.`,
  discount: 'Descuento de esta línea en porcentaje. Ej.: 10 resta el 10 % del precio.',
  cost: `Costo unitario estimado en ${baseCurrency.value} (materiales, mano de obra y gastos). Se congela al confirmar; en líneas de stock es el costo del stock.`,
  delivery: 'Entregado: ya lo recibió el cliente. Programado: está en una entrega por realizar. Pendiente: falta programar.',
  fromStock: 'Marcado: el mueble sale del stock terminado y no se fabrica en la OT. Al confirmar se verifica que haya stock.',
}))

const goFurniture = (l: ProduccionOrderLine) => router.push(`${PRODUCCION_BASE_PATH}/catalogo/${l.furnitureId}`)

const medidaOpen = ref(false)
const medidaLineId = ref<string | null>(null)
function openMedida(lineId: string | null) {
  medidaLineId.value = lineId
  medidaOpen.value = true
}

const rowActions = (l: ProduccionOrderLine) => [
  ...(props.editable && l.kind === 'CUSTOM'
    ? [{ label: 'Costear a medida', icon: 'lucide:ruler', onClick: () => openMedida(l.id) }]
    : []),
  { label: 'Ver ficha del mueble', icon: 'lucide:armchair', onClick: () => void goFurniture(l) },
  ...(props.editable
    ? [{ label: 'Quitar línea', icon: 'lucide:trash-2', danger: true, separator: true, onClick: () => void removeLine(l) }]
    : []),
]

// ── Agregar de catálogo ───────────────────────────────────────────────────
const catalogOpen = ref(false)
const { data: furniture, isLoading: loadingFurniture } = useProduccionActiveCatalog(catalogOpen)
const furnitureOptions = computed(() =>
  (furniture.value ?? []).map((f) => ({
    value: f.id,
    label: `${f.code} · ${f.name}`,
    description: `${f.category} · ${format(f.referencePrice, f.referencePriceCurrency as CurrencyCode)}`,
  })),
)
const catalogForm = reactive({
  furnitureId: '',
  quantity: 1 as number | '',
  unitPrice: '',
  discountPercent: '' as number | '',
  fromStock: false,
})
const catalogSubmitted = ref(false)
const selectedFurniture = computed(() => (furniture.value ?? []).find((f) => f.id === catalogForm.furnitureId) ?? null)
// El listado no trae el stock terminado: se lee de la ficha del mueble elegido
const selectedId = computed(() => catalogForm.furnitureId)
const { data: selectedDetail } = useProduccionCatalogDetail(selectedId)
const stockQty = computed(() =>
  selectedDetail.value && selectedDetail.value.id === catalogForm.furnitureId ? selectedDetail.value.finishedStockQty : null,
)
const prefill = () => {
  const f = selectedFurniture.value
  if (!f) return null
  return catalogPrefillPrice({
    referencePrice: f.referencePrice,
    referenceCurrency: f.referencePriceCurrency,
    quotationCurrency: cur.value,
    baseCurrency: baseCurrency.value,
    exchangeRate: o.value.exchangeRate,
  })
}
const priceNote = computed(() => {
  const f = selectedFurniture.value
  if (!f || f.referencePriceCurrency === cur.value) return ''
  const refPrice = format(f.referencePrice, f.referencePriceCurrency as CurrencyCode)
  return prefill() == null
    ? `Precio de referencia ${refPrice}: ingrese el precio en ${cur.value} (no se convierte sin tipo de cambio).`
    : `Convertido desde ${refPrice} con TC ${o.value.exchangeRate}.`
})
watch(
  () => catalogForm.furnitureId,
  () => {
    const p = prefill()
    if (selectedFurniture.value) catalogForm.unitPrice = p == null ? '' : String(p)
  },
)
const catalogErrors = computed(() => ({
  furnitureId: catalogForm.furnitureId ? '' : 'Elija un mueble',
  quantity: Number(catalogForm.quantity) > 0 ? '' : 'Mayor que 0',
  unitPrice: (parsePriceInput(catalogForm.unitPrice) ?? -1) >= 0 ? '' : `Ingrese un precio válido en ${cur.value}`,
  discountPercent: num(catalogForm.discountPercent) >= 0 && num(catalogForm.discountPercent) <= 100 ? '' : 'Entre 0 y 100',
}))
const cErr = (k: keyof typeof catalogErrors.value) => (catalogSubmitted.value ? catalogErrors.value[k] : '')
const stockWarning = computed(() =>
  catalogForm.fromStock && stockQty.value != null && Number(catalogForm.quantity) > stockQty.value
    ? `Solo hay ${stockQty.value} en stock terminado: al confirmar el pedido se rechazará.`
    : '',
)
function openCatalog() {
  Object.assign(catalogForm, { furnitureId: '', quantity: 1, unitPrice: '', discountPercent: '', fromStock: false })
  catalogSubmitted.value = false
  catalogOpen.value = true
}
async function submitCatalog() {
  catalogSubmitted.value = true
  if (Object.values(catalogErrors.value).some(Boolean)) return
  try {
    await addLine.mutateAsync({
      id: o.value.id,
      payload: {
        kind: 'CATALOG',
        furnitureId: catalogForm.furnitureId,
        quantity: Number(catalogForm.quantity),
        unitPrice: parsePriceInput(catalogForm.unitPrice)!,
        discountPercent: catalogForm.discountPercent === '' ? null : Number(catalogForm.discountPercent),
        fromStock: catalogForm.fromStock,
      },
    })
    catalogOpen.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-gray-800">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-white/90">Líneas</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Precios en {{ cur }}<template v-if="cur !== baseCurrency"> · costos en {{ baseCurrency }}<template v-if="o.exchangeRate"> (TC {{ o.exchangeRate }})</template></template>
          </p>
        </div>
        <div v-if="editable" class="flex flex-wrap gap-2">
          <BaseButton variant="outline" size="sm" icon="lucide:book-open" class="flex-1 sm:flex-none" @click="openCatalog">Agregar de catálogo</BaseButton>
          <BaseButton variant="outline" size="sm" icon="lucide:ruler" class="flex-1 sm:flex-none" @click="openMedida(null)">Agregar a medida</BaseButton>
        </div>
      </div>

      <div v-if="!lines.length" class="px-4 py-12 text-center">
        <AppIcon icon="lucide:list-plus" :size="28" class="mx-auto mb-2 text-gray-400" />
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Sin líneas. {{ editable ? 'Agregue muebles del catálogo, a medida o desde stock terminado.' : '' }}
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th class="min-w-60 px-3 py-2">Descripción</th>
              <th class="w-20 px-3 py-2 text-right">Cant.</th>
              <th class="w-32 px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">P.U. <HelpTooltip :text="COLUMN_HELP.unitPrice" :size="13" width="w-64" /></span>
              </th>
              <th class="w-24 px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Desc. % <HelpTooltip :text="COLUMN_HELP.discount" :size="13" width="w-64" /></span>
              </th>
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Costo est. <HelpTooltip :text="COLUMN_HELP.cost" :size="13" width="w-64" /></span>
              </th>
              <th v-if="showDelivery" class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Entregas <HelpTooltip :text="COLUMN_HELP.delivery" :size="13" width="w-64" /></span>
              </th>
              <th class="px-3 py-2 text-right">Subtotal</th>
              <th class="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="l in liveLines" :key="l.id" class="align-top">
              <td class="px-3 py-2">
                <FormInput
                  v-if="editable"
                  v-model="l.draft.description"
                  size="xs"
                  variant="cell"
                  aria-label="Descripción"
                  @focus="editingId = l.id"
                  @blur="commitLine(l.server)"
                />
                <span v-else class="font-medium text-gray-800 dark:text-white/90">{{ l.description }}</span>
                <span class="mt-0.5 block px-2 text-xs text-gray-500 dark:text-gray-400">
                  {{ l.furnitureCode }}<template v-if="l.dimensionsText"> · {{ l.dimensionsText }}</template>
                </span>
                <div class="mt-1 flex flex-wrap items-center gap-2 px-2">
                  <Badge :variant="l.kind === 'CUSTOM' ? 'info' : 'neutral'">{{ l.kind === 'CUSTOM' ? 'A medida' : 'Catálogo' }}</Badge>
                  <span v-if="editable && l.kind === 'CATALOG'" class="inline-flex items-center gap-1">
                    <FormCheckbox
                      :model-value="l.fromStock"
                      label="De stock"
                      :disabled="updateLine.isPending.value"
                      @update:model-value="(v: boolean) => toggleFromStock(l.server, v)"
                    />
                    <HelpTooltip :text="COLUMN_HELP.fromStock" :size="13" width="w-64" />
                  </span>
                  <Badge v-else-if="l.fromStock" variant="success">De stock</Badge>
                </div>
              </td>
              <td class="px-3 py-2 text-right">
                <FormInput
                  v-if="editable"
                  v-model="l.draft.quantity"
                  type="number"
                  min="0"
                  step="any"
                  size="xs"
                  variant="cell"
                  input-class="text-right"
                  aria-label="Cantidad"
                  @focus="editingId = l.id"
                  @blur="commitLine(l.server)"
                />
                <span v-else class="whitespace-nowrap tabular-nums">{{ l.quantity }}</span>
              </td>
              <td class="px-3 py-2 text-right">
                <FormInput
                  v-if="editable"
                  v-model="l.draft.unitPrice"
                  type="text"
                  inputmode="decimal"
                  size="xs"
                  variant="cell"
                  input-class="text-right"
                  aria-label="Precio unitario"
                  @focus="editingId = l.id"
                  @blur="commitLine(l.server)"
                />
                <span v-else class="whitespace-nowrap tabular-nums">{{ format(l.unitPrice, cur) }}</span>
              </td>
              <td class="px-3 py-2 text-right">
                <FormInput
                  v-if="editable"
                  v-model="l.draft.discountPercent"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  size="xs"
                  variant="cell"
                  input-class="text-right"
                  aria-label="Descuento %"
                  @focus="editingId = l.id"
                  @blur="commitLine(l.server)"
                />
                <span v-else class="whitespace-nowrap tabular-nums">{{ l.discountPercent ? `${l.discountPercent} %` : '—' }}</span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                <template v-if="l.fromStock && l.actualUnitCost != null">
                  {{ format(l.actualUnitCost, baseCurrency) }}
                  <span class="block text-xs text-gray-400">costo stock</span>
                </template>
                <template v-else>
                  {{ l.estimatedUnitCost == null ? '—' : format(l.estimatedUnitCost, baseCurrency) }}
                  <span v-if="l.estimatedUnitCost != null" class="block text-xs text-gray-400">{{ l.estimateBackfilled ? 'retroactivo' : 'congelado' }}</span>
                </template>
              </td>
              <td v-if="showDelivery" class="whitespace-nowrap px-3 py-2 text-right text-xs leading-5 tabular-nums">
                <span class="block text-gray-600 dark:text-gray-300">Entregado {{ l.deliveredQty }}</span>
                <span class="block text-gray-500 dark:text-gray-400">Programado {{ l.scheduledQty }}</span>
                <span class="block font-medium" :class="l.pendingQty > 0 ? 'text-warning-600 dark:text-warning-500' : 'text-gray-400'">Pendiente {{ l.pendingQty }}</span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right font-medium tabular-nums text-gray-800 dark:text-white/90">
                {{ format(liveSubtotal(l), cur) }}
              </td>
              <td class="px-2 py-2 text-right">
                <ActionsDropdown :items="rowActions(l.server)" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <div class="flex justify-end">
      <BaseCard padding="sm" class="block w-full max-w-md">
        <dl class="space-y-2 text-sm">
          <div class="flex items-center justify-between">
            <dt class="text-gray-500 dark:text-gray-400">Suma de líneas</dt>
            <dd class="tabular-nums">{{ format(totals.grossSubtotal, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
              Descuento
              <HelpTooltip :size="13" width="w-64" :text="`Monto en ${cur} que se resta a la suma de líneas, antes del IGV. Es aparte del descuento % de cada línea.`" />
            </dt>
            <dd class="w-36 text-right">
              <FormInput
                v-if="editable"
                v-model="discountDraft"
                type="number"
                min="0"
                step="0.01"
                size="xs"
                input-class="text-right"
                aria-label="Descuento global"
                @blur="commitDiscount"
              />
              <span v-else class="tabular-nums">{{ o.discountAmount ? `− ${format(o.discountAmount, cur)}` : '—' }}</span>
            </dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="text-gray-500 dark:text-gray-400">Subtotal</dt>
            <dd class="tabular-nums">{{ format(totals.subtotal, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">
              <FormCheckbox
                v-if="editable"
                :model-value="o.igvEnabled"
                :label="`IGV ${o.igvPercent} %`"
                :disabled="update.isPending.value"
                @update:model-value="toggleIgv"
              />
              <template v-else>{{ o.igvEnabled ? `IGV ${o.igvPercent} %` : 'Sin IGV' }}</template>
            </dt>
            <dd class="tabular-nums">{{ format(totals.igv, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between border-t border-gray-200 pt-2 text-base font-semibold dark:border-gray-800">
            <dt class="text-gray-800 dark:text-white/90">Total</dt>
            <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ format(totals.total, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
              Adelanto sugerido ({{ o.depositPercent }} %)
              <HelpTooltip :size="13" width="w-64" text="Total × porcentaje de adelanto del pedido. Es una referencia para el primer cobro; el porcentaje se define en «Condiciones»." />
            </dt>
            <dd class="tabular-nums">{{ format(totals.suggestedDeposit, cur) }}</dd>
          </div>
        </dl>
      </BaseCard>
    </div>

    <BaseModal v-model="catalogOpen" title="Agregar de catálogo" size="md">
      <form id="produccion-ped-catalog-line" class="space-y-4" novalidate @submit.prevent="submitCatalog">
        <FormCombobox
          v-model="catalogForm.furnitureId"
          :options="furnitureOptions"
          :loading="loadingFurniture"
          label="Mueble"
          placeholder="Buscar por código o nombre…"
          required
          :error="cErr('furnitureId')"
        />
        <div class="grid gap-4 sm:grid-cols-3">
          <FormInput v-model="catalogForm.quantity" type="number" min="0" step="any" label="Cantidad" required :error="cErr('quantity')" />
          <FormInput
            v-model="catalogForm.unitPrice"
            type="text"
            inputmode="decimal"
            :label="`Precio unit. (${cur})`"
            required
            :error="cErr('unitPrice')"
          />
          <FormInput
            v-model="catalogForm.discountPercent"
            type="number"
            min="0"
            max="100"
            step="any"
            label="Desc. %"
            help="Descuento de esta línea en porcentaje (0 a 100). Déjelo vacío si no hay descuento."
            :error="cErr('discountPercent')"
          />
        </div>
        <p v-if="priceNote" class="text-xs text-gray-500 dark:text-gray-400">{{ priceNote }}</p>
        <FormCheckbox
          v-model="catalogForm.fromStock"
          label="Entregar desde stock terminado"
          help="El mueble ya fabricado sale del almacén y no se incluye en la orden de trabajo. Si no alcanza el stock, el pedido no se podrá confirmar."
          :description="catalogForm.furnitureId ? `Stock terminado: ${stockQty ?? '…'} · no pasa por la OT` : 'No pasa por la OT'"
        />
        <p v-if="stockWarning" class="text-xs text-warning-600 dark:text-warning-500">{{ stockWarning }}</p>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="catalogOpen = false">Cancelar</BaseButton>
          <BaseButton variant="primary" type="submit" form="produccion-ped-catalog-line" icon="lucide:plus" :loading="addLine.isPending.value">
            Agregar línea
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <ProduccionLineaMedidaModal v-model:open="medidaOpen" :quotation="o" :line-id="medidaLineId" target="order" />
  </div>
</template>
