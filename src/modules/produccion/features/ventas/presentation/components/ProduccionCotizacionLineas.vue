<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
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
import { useQuotationMutations } from '../composables/useProduccionSales'
import { catalogPrefillPrice, lineMarginPercent, parsePriceInput } from '../../domain/quotation-rules'
import type { ProduccionQuotationDetail, ProduccionQuotationLine } from '../../domain/sales.types'
import ProduccionLineaMedidaModal from './ProduccionLineaMedidaModal.vue'
import { useProduccionActiveCatalog } from '../../../../presentation/composables/useProduccionEntityOptions'
/**
 * ProduccionCotizacionLineas — editor de líneas (catálogo y a medida) con totales en vivo.
 * En borrador cada fila se edita en la tabla y se guarda al salir del campo (si falla, vuelve
 * al valor anterior). Fuera de borrador la tabla es de solo lectura.
 */

const props = defineProps<{ quotation: ProduccionQuotationDetail; editable: boolean }>()

const router = useRouter()
const { format, baseCurrency } = useProduccionMoney()
const { updateLine, deleteLine, reorderLines, addLine, update } = useQuotationMutations()

const q = computed(() => props.quotation)
const cur = computed<CurrencyCode>(() => q.value.currency)
const lines = computed(() => [...q.value.lines].sort((a, b) => a.sortOrder - b.sortOrder))

// ── Borradores por fila (edición en la tabla) ─────────────────────────────
interface RowDraft {
  description: string
  quantity: number | ''
  /** Texto: un precio borrado queda vacío (FormInput numérico lo convertiría en 0). */
  unitPrice: string
  discountPercent: number | ''
}
const drafts = reactive<Record<string, RowDraft>>({})
const editingId = ref<string | null>(null)
const toDraft = (l: ProduccionQuotationLine): RowDraft => ({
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

// ── Descuento global e IGV (cabecera) ─────────────────────────────────────
const discountDraft = ref<number | ''>(q.value.discountAmount)
watch(
  () => q.value.discountAmount,
  (v) => (discountDraft.value = v),
)
const totals = computed(() =>
  computeDocumentTotals({
    lines: liveLines.value,
    discountAmount: num(discountDraft.value),
    igvEnabled: q.value.igvEnabled,
    igvPercent: q.value.igvPercent,
    depositPercent: q.value.depositPercent,
  }),
)

async function commitDiscount() {
  const v = num(discountDraft.value)
  if (v === q.value.discountAmount) return
  if (v < 0) {
    discountDraft.value = q.value.discountAmount
    void markapAlert.toast.error('El descuento no puede ser negativo')
    return
  }
  try {
    await update.mutateAsync({ id: q.value.id, payload: { discountAmount: v } })
  } catch {
    discountDraft.value = q.value.discountAmount
  }
}
async function toggleIgv(v: boolean) {
  try {
    await update.mutateAsync({ id: q.value.id, payload: { igvEnabled: v } })
  } catch {
    void 0
  }
}

// ── Guardado por fila ─────────────────────────────────────────────────────
function rowError(d: RowDraft): string {
  if (!d.description.trim()) return 'La descripción no puede quedar vacía'
  if (d.quantity === '' || Number(d.quantity) <= 0) return 'La cantidad debe ser mayor que 0'
  const price = parsePriceInput(d.unitPrice)
  if (price == null || price < 0) return 'Ingrese un precio válido'
  const disc = num(d.discountPercent)
  if (disc < 0 || disc > 100) return 'El descuento debe estar entre 0 y 100'
  return ''
}

async function commitLine(line: ProduccionQuotationLine) {
  editingId.value = null
  const d = drafts[line.id]
  if (!d) return
  // Se valida antes de comparar: un precio borrado nunca se guarda como 0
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
    await updateLine.mutateAsync({ id: q.value.id, lineId: line.id, payload })
  } catch (e) {
    drafts[line.id] = toDraft(line)
    void markapAlert.toast.error('No se guardó la línea', getApiErrorMessage(e))
  }
}

async function move(idx: number, dir: -1 | 1) {
  const ids = lines.value.map((l) => l.id)
  const j = idx + dir
  if (j < 0 || j >= ids.length) return
  const tmp = ids[idx]!
  ids[idx] = ids[j]!
  ids[j] = tmp
  try {
    await reorderLines.mutateAsync({ id: q.value.id, lineIds: ids })
  } catch {
    void 0
  }
}

async function removeLine(line: ProduccionQuotationLine) {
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
    await deleteLine.mutateAsync({ id: q.value.id, lineId: line.id })
  } catch {
    void 0
  }
}

const marginOf = (l: (typeof liveLines.value)[number]) =>
  lineMarginPercent({
    netUnitPrice: l.unitPrice * (1 - l.discountPercent / 100),
    estimatedUnitCost: l.estimatedUnitCost,
    quotationCurrency: cur.value,
    baseCurrency: baseCurrency.value,
    exchangeRate: q.value.exchangeRate,
  })
const marginClass = (m: number | null) =>
  m == null ? 'text-gray-400' : m < 0 ? 'text-error-600 dark:text-error-500' : m < 15 ? 'text-warning-600 dark:text-warning-500' : 'text-success-600 dark:text-success-500'

const COLUMN_HELP = computed(() => ({
  unitPrice: `Precio por unidad en ${cur.value}, antes del descuento. «sug.» es el precio sugerido: costo estimado más la utilidad configurada.`,
  discount: 'Descuento de esta línea en porcentaje. Ej.: 10 resta el 10 % del precio.',
  cost: `Costo unitario del mueble en ${baseCurrency.value} (materiales, mano de obra y gastos), según su costeo actual. Se congela al aceptar la cotización.`,
  margin: 'Ganancia sobre el precio con descuento: (precio − costo) ÷ precio. En ámbar si es menor que 15 %; en rojo si se pierde dinero.',
}))

const goFurniture = (l: ProduccionQuotationLine) => router.push(`${PRODUCCION_BASE_PATH}/catalogo/${l.furnitureId}`)

// ── A medida ──────────────────────────────────────────────────────────────
const medidaOpen = ref(false)
const medidaLineId = ref<string | null>(null)
function openMedida(lineId: string | null) {
  medidaLineId.value = lineId
  medidaOpen.value = true
}

const rowActions = (l: ProduccionQuotationLine) => [
  ...(props.editable && l.kind === 'CUSTOM'
    ? [{ label: 'Editar a medida', icon: 'lucide:ruler', onClick: () => openMedida(l.id) }]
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
const catalogForm = reactive({ furnitureId: '', quantity: 1 as number | '', unitPrice: '', discountPercent: '' as number | '' })
const catalogSubmitted = ref(false)
const selectedFurniture = computed(() => (furniture.value ?? []).find((f) => f.id === catalogForm.furnitureId) ?? null)
const priceNote = computed(() => {
  const f = selectedFurniture.value
  if (!f || f.referencePriceCurrency === cur.value) return ''
  const ref = format(f.referencePrice, f.referencePriceCurrency as CurrencyCode)
  return catalogPrefillPrice({
    referencePrice: f.referencePrice,
    referenceCurrency: f.referencePriceCurrency,
    quotationCurrency: cur.value,
    baseCurrency: baseCurrency.value,
    exchangeRate: q.value.exchangeRate,
  }) == null
    ? `Precio de referencia ${ref}: ingrese el precio en ${cur.value} (no se convierte sin tipo de cambio).`
    : `Convertido desde ${ref} con TC ${q.value.exchangeRate}.`
})
watch(
  () => catalogForm.furnitureId,
  () => {
    const f = selectedFurniture.value
    if (!f) return
    const p = catalogPrefillPrice({
      referencePrice: f.referencePrice,
      referenceCurrency: f.referencePriceCurrency,
      quotationCurrency: cur.value,
      baseCurrency: baseCurrency.value,
      exchangeRate: q.value.exchangeRate,
    })
    catalogForm.unitPrice = p == null ? '' : String(p)
  },
)
const catalogErrors = computed(() => ({
  furnitureId: catalogForm.furnitureId ? '' : 'Elija un mueble',
  quantity: Number(catalogForm.quantity) > 0 ? '' : 'Mayor que 0',
  unitPrice: (parsePriceInput(catalogForm.unitPrice) ?? -1) >= 0 ? '' : `Ingrese un precio válido en ${cur.value}`,
  discountPercent: num(catalogForm.discountPercent) >= 0 && num(catalogForm.discountPercent) <= 100 ? '' : 'Entre 0 y 100',
}))
const cErr = (k: keyof typeof catalogErrors.value) => (catalogSubmitted.value ? catalogErrors.value[k] : '')
function openCatalog() {
  Object.assign(catalogForm, { furnitureId: '', quantity: 1, unitPrice: '', discountPercent: '' })
  catalogSubmitted.value = false
  catalogOpen.value = true
}
async function submitCatalog() {
  catalogSubmitted.value = true
  if (Object.values(catalogErrors.value).some(Boolean)) return
  try {
    await addLine.mutateAsync({
      id: q.value.id,
      payload: {
        kind: 'CATALOG',
        furnitureId: catalogForm.furnitureId,
        quantity: Number(catalogForm.quantity),
        unitPrice: parsePriceInput(catalogForm.unitPrice)!,
        discountPercent: catalogForm.discountPercent === '' ? null : Number(catalogForm.discountPercent),
      },
    })
    catalogOpen.value = false
  } catch {
    void 0
  }
}

const marginLabel = computed(() =>
  q.value.estimatedMargin == null ? '—' : format(q.value.estimatedMargin, baseCurrency.value),
)
</script>

<template>
  <div class="space-y-4">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-gray-800">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-white/90">Líneas</p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Precios en {{ cur }}<template v-if="cur !== baseCurrency"> · costos y márgenes en {{ baseCurrency }}<template v-if="q.exchangeRate"> (TC {{ q.exchangeRate }})</template></template>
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
          Sin líneas. {{ editable ? 'Agregue muebles del catálogo o a medida.' : '' }}
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full text-sm">
          <thead>
            <tr class="border-b border-gray-200 text-left text-xs font-medium whitespace-nowrap text-gray-500 dark:border-gray-800 dark:text-gray-400">
              <th v-if="editable" class="w-12 px-2 py-2" />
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
              <th class="px-3 py-2 text-right">
                <span class="inline-flex items-center gap-1">Margen <HelpTooltip :text="COLUMN_HELP.margin" :size="13" width="w-64" /></span>
              </th>
              <th class="px-3 py-2 text-right">Subtotal</th>
              <th class="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="(l, idx) in liveLines" :key="l.id" class="align-top">
              <td v-if="editable" class="px-2 py-2">
                <div class="flex flex-col">
                  <IconButton icon="lucide:chevron-up" label="Subir" size="xs" :disabled="idx === 0 || reorderLines.isPending.value" @click="move(idx, -1)" />
                  <IconButton icon="lucide:chevron-down" label="Bajar" size="xs" :disabled="idx === liveLines.length - 1 || reorderLines.isPending.value" @click="move(idx, 1)" />
                </div>
              </td>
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
                <span class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 px-2 text-xs text-gray-500 dark:text-gray-400">
                  <Badge :variant="l.kind === 'CUSTOM' ? 'info' : 'neutral'">{{ l.kind === 'CUSTOM' ? 'A medida' : 'Catálogo' }}</Badge>
                  <span>{{ l.furnitureCode }}<template v-if="l.dimensionsText"> · {{ l.dimensionsText }}</template></span>
                </span>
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
                <span v-if="l.suggestedUnitPrice != null" class="mt-0.5 block whitespace-nowrap text-xs text-gray-400">sug. {{ format(l.suggestedUnitPrice, cur) }}</span>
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
                {{ l.estimatedUnitCost == null ? '—' : format(l.estimatedUnitCost, baseCurrency) }}
                <span v-if="l.isEstimateFrozen" class="block text-xs text-gray-400">{{ l.estimateBackfilled ? 'retroactivo' : 'congelado' }}</span>
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right tabular-nums" :class="marginClass(marginOf(l))">
                {{ marginOf(l) == null ? '—' : `${marginOf(l)!.toFixed(1)} %` }}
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

    <!-- Totales -->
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
              <span v-else class="tabular-nums">{{ q.discountAmount ? `− ${format(q.discountAmount, cur)}` : '—' }}</span>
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
                :model-value="q.igvEnabled"
                :label="`IGV ${q.igvPercent} %`"
                :disabled="update.isPending.value"
                @update:model-value="toggleIgv"
              />
              <template v-else>{{ q.igvEnabled ? `IGV ${q.igvPercent} %` : 'Sin IGV' }}</template>
            </dt>
            <dd class="tabular-nums">{{ format(totals.igv, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between border-t border-gray-200 pt-2 text-base font-semibold dark:border-gray-800">
            <dt class="text-gray-800 dark:text-white/90">Total</dt>
            <dd class="tabular-nums text-gray-800 dark:text-white/90">{{ format(totals.total, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
              Adelanto sugerido ({{ q.depositPercent }} %)
              <HelpTooltip :size="13" width="w-64" text="Total × porcentaje de adelanto de la cotización. Sale impreso como forma de pago; el porcentaje se define en «Condiciones»." />
            </dt>
            <dd class="tabular-nums">{{ format(totals.suggestedDeposit, cur) }}</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="flex items-center gap-1 text-gray-500 dark:text-gray-400">
              Margen estimado ({{ baseCurrency }})
              <HelpTooltip :size="13" width="w-64" text="Subtotal sin IGV, llevado a moneda base, menos el costo estimado de las líneas guardadas. No sale en la cotización impresa." />
            </dt>
            <dd class="tabular-nums" :class="q.estimatedMargin != null && q.estimatedMargin < 0 ? 'text-error-600' : ''">{{ marginLabel }}</dd>
          </div>
        </dl>
      </BaseCard>
    </div>

    <!-- Agregar de catálogo -->
    <BaseModal v-model="catalogOpen" title="Agregar de catálogo" size="md">
      <form id="produccion-cot-catalog-line" class="space-y-4" novalidate @submit.prevent="submitCatalog">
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
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="catalogOpen = false">Cancelar</BaseButton>
          <BaseButton variant="primary" type="submit" form="produccion-cot-catalog-line" icon="lucide:plus" :loading="addLine.isPending.value">
            Agregar línea
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <ProduccionLineaMedidaModal v-model:open="medidaOpen" :quotation="q" :line-id="medidaLineId" />
  </div>
</template>
