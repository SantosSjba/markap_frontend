<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import ProduccionCostBreakdown from '../../../../presentation/components/ProduccionCostBreakdown.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import { useProduccionFurnitureCategoryOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import {
  useProduccionCatalogDetail,
  useProduccionFurnitureCostingPreview,
  useUpdateProduccionCatalogItem,
} from '../../../catalogo/presentation/composables/useProduccionCatalog'
import {
  bomDraftsFromDetail,
  bomDraftsToPayload,
  isBomDraftComplete,
  type BomLineDraft,
} from '../../../catalogo/presentation/bom-draft'
import type { FurnitureCostingQuery } from '../../../catalogo/domain/catalog.types'
import ProduccionFurnitureBomEditor from '../../../catalogo/presentation/components/ProduccionFurnitureBomEditor.vue'
import ProduccionManoObraTab from '../../../catalogo/presentation/components/ProduccionManoObraTab.vue'
import ProduccionGastosTab from '../../../catalogo/presentation/components/ProduccionGastosTab.vue'
import { useOrderMutations, useQuotationMutations } from '../composables/useProduccionSales'
import { parsePriceInput } from '../../domain/quotation-rules'
import type {
  AddQuotationLinePayload,
  ProduccionQuotationDetail,
  UpdateQuotationLinePayload,
} from '../../domain/sales.types'
/**
 * ProduccionLineaMedidaModal — mueble a medida en dos pasos.
 * 1. Datos: crea la línea CUSTOM (y su ficha privada). Se puede guardar con precio directo.
 * 2. Costeo opcional de esa ficha: BOM · Mano de obra · Gastos, desglose y precio sugerido
 *    con la moneda y el TC de la cotización («Usar precio sugerido» exige TC si la moneda ≠ base).
 * Con `lineId` abre directamente el paso 2 de una línea existente.
 * `target="order"` trabaja sobre un pedido directo (mismas rutas `/lines` del pedido).
 */

/** Lo que el modal necesita del documento (cotización o pedido). */
export interface MedidaDocument {
  id: string
  currency: ProduccionQuotationDetail['currency']
  exchangeRate: number | null
  lines: {
    id: string
    furnitureId: string
    furnitureCode: string
    dimensionsText: string | null
    description: string
    unitPrice: number
    utilityPercent: number | null
  }[]
}

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{ quotation: MedidaDocument; lineId?: string | null; target?: 'quotation' | 'order' }>(),
  { lineId: null, target: 'quotation' },
)

const { format, baseCurrency } = useProduccionMoney()
const { data: config } = useProduccionConfigBootstrap()
const { options: categoryOptions, defaultCategory } = useProduccionFurnitureCategoryOptions()
const quotationMutations = useQuotationMutations()
const orderMutations = useOrderMutations()
const docLabel = computed(() => (props.target === 'order' ? 'del pedido' : 'de la cotización'))
const addLine = computed(() =>
  props.target === 'order' ? orderMutations.addLine : quotationMutations.addLine,
)
const updateLine = computed(() =>
  props.target === 'order' ? orderMutations.updateLine : quotationMutations.updateLine,
)
const addPending = computed(() => addLine.value.isPending.value)
const updatePending = computed(() => updateLine.value.isPending.value)
function mutateAdd(payload: AddQuotationLinePayload): Promise<{ lines: { id: string }[] }> {
  return props.target === 'order'
    ? orderMutations.addLine.mutateAsync({ id: props.quotation.id, payload })
    : quotationMutations.addLine.mutateAsync({ id: props.quotation.id, payload })
}
function mutateUpdate(lineId: string, payload: UpdateQuotationLinePayload): Promise<unknown> {
  return props.target === 'order'
    ? orderMutations.updateLine.mutateAsync({ id: props.quotation.id, lineId, payload })
    : quotationMutations.updateLine.mutateAsync({ id: props.quotation.id, lineId, payload })
}

const step = ref<1 | 2>(1)
const currentLineId = ref<string | null>(null)
const line = computed(() => props.quotation.lines.find((l) => l.id === currentLineId.value) ?? null)
const furnitureId = computed(() => line.value?.furnitureId ?? '')
const cur = computed(() => props.quotation.currency)

// ── Paso 1: datos ─────────────────────────────────────────────────────────
const form = reactive({
  name: '',
  category: '',
  dimensionsText: '',
  widthCm: '' as number | '',
  depthCm: '' as number | '',
  heightCm: '' as number | '',
  finish: '',
  material: '',
  quantity: 1 as number | '',
  /** Texto: vacío = sin precio (se confirma antes de guardar 0). */
  unitPrice: '',
})
const submitted = ref(false)

const errors = computed(() => ({
  name: form.name.trim() ? '' : 'Ingrese el nombre del mueble',
  category: form.category ? '' : 'Seleccione la categoría',
  quantity: Number(form.quantity) > 0 ? '' : 'Mayor que 0',
  unitPrice:
    !form.unitPrice.trim() || (parsePriceInput(form.unitPrice) ?? -1) >= 0 ? '' : 'Ingrese un precio válido',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')
const numOrNull = (v: number | '') => (v === '' || !Number.isFinite(Number(v)) || Number(v) <= 0 ? null : Number(v))

async function createLine(thenCost: boolean) {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  if (!thenCost && !form.unitPrice.trim()) {
    const ok = await markapAlert.confirm({
      title: '¿Guardar sin precio?',
      text: 'La línea quedará con precio 0. Podrá ingresarlo en la tabla o costear el mueble después.',
      confirmText: 'Guardar',
    })
    if (!ok) return
  }
  const before = new Set(props.quotation.lines.map((l) => l.id))
  const dims = form.dimensionsText.trim() || null
  try {
    const detail = await mutateAdd({
        kind: 'CUSTOM',
        custom: {
          name: form.name.trim(),
          category: form.category,
          dimensionsText: dims,
          finish: form.finish.trim() || null,
          material: form.material.trim() || null,
          widthCm: numOrNull(form.widthCm),
          depthCm: numOrNull(form.depthCm),
          heightCm: numOrNull(form.heightCm),
        },
        quantity: Number(form.quantity),
        unitPrice: parsePriceInput(form.unitPrice) ?? 0,
        description: form.name.trim(),
        dimensionsText: dims,
    })
    if (!thenCost) {
      void markapAlert.toast.success('Mueble a medida agregado')
      open.value = false
      return
    }
    const created = detail.lines.find((l) => !before.has(l.id))
    if (!created) {
      open.value = false
      return
    }
    currentLineId.value = created.id
    step.value = 2
  } catch {
    void 0
  }
}

// ── Paso 2: costeo ────────────────────────────────────────────────────────
const TABS = [
  { id: 'bom', label: 'Materiales (BOM)', icon: 'lucide:layers' },
  { id: 'mano-obra', label: 'Mano de obra', icon: 'lucide:hammer' },
  { id: 'gastos', label: 'Gastos', icon: 'lucide:coins' },
] as const
type TabId = (typeof TABS)[number]['id']
const activeTab = ref<TabId>('bom')

const { data: furniture, isLoading: loadingFurniture } = useProduccionCatalogDetail(furnitureId)
const updateFurniture = useUpdateProduccionCatalogItem(furnitureId)

const bomLines = ref<BomLineDraft[]>([])
const bomSnapshot = ref('[]')
const bomDirty = computed(() => JSON.stringify(bomLines.value) !== bomSnapshot.value)
let bomLoadedFor = ''
watch(
  furniture,
  (d) => {
    if (!d) return
    if (d.id === bomLoadedFor && bomDirty.value) return
    bomLoadedFor = d.id
    bomLines.value = bomDraftsFromDetail(d.bomLines)
    bomSnapshot.value = JSON.stringify(bomLines.value)
  },
  { immediate: true },
)
const incompleteBom = computed(() => bomLines.value.filter((l) => !isBomDraftComplete(l)).length)

async function saveBom() {
  if (incompleteBom.value) {
    void markapAlert.toast.error(
      'Hay líneas incompletas',
      'Cada línea necesita material (o nombre y unidad) y una cantidad mayor a 0.',
    )
    return
  }
  try {
    await updateFurniture.mutateAsync({ bomLines: bomDraftsToPayload(bomLines.value) })
    bomSnapshot.value = JSON.stringify(bomLines.value)
  } catch {
    void 0
  }
}

const utility = ref<number | ''>(30)
const utilityTouched = ref(false)
const defaultUtility = () =>
  line.value?.utilityPercent ?? config.value?.settings.defaultUtilityPercent ?? 30
watch([currentLineId, () => config.value?.settings.defaultUtilityPercent], () => {
  if (!utilityTouched.value) utility.value = defaultUtility()
})

const needsRate = computed(() => cur.value !== baseCurrency.value)
const canPrice = computed(() => !needsRate.value || (props.quotation.exchangeRate ?? 0) > 0)
const utilityValid = computed(() => utility.value !== '' && Number(utility.value) >= 0)
// Sin TC el desglose se pide en moneda base (sin precio sugerido): nunca se asume TC = 1
const costingQuery = computed<FurnitureCostingQuery>(() => ({
  utility: Number(utility.value) || 0,
  currency: canPrice.value ? cur.value : baseCurrency.value,
  ...(canPrice.value && needsRate.value ? { exchangeRate: props.quotation.exchangeRate! } : {}),
}))
const costingEnabled = computed(() => step.value === 2 && open.value && utilityValid.value)
const {
  data: costing,
  isFetching: loadingCosting,
  isError: costingIsError,
  error: costingError,
} = useProduccionFurnitureCostingPreview(furnitureId, costingQuery, costingEnabled)
const suggested = computed(() => (canPrice.value ? (costing.value?.suggestedUnitPrice ?? null) : null))

const useSuggestedTitle = computed(() => {
  if (!canPrice.value) return `Indique el tipo de cambio ${docLabel.value} (${baseCurrency.value} por 1 ${cur.value}) para calcular el precio sugerido`
  if (bomDirty.value) return 'Guarde el BOM antes de usar el precio sugerido'
  if (suggested.value == null) return 'Sin precio sugerido todavía'
  return ''
})

async function applySuggested() {
  if (!line.value || suggested.value == null || !canPrice.value) return
  try {
    await mutateUpdate(line.value.id, { unitPrice: suggested.value, utilityPercent: Number(utility.value) })
    void markapAlert.toast.success(`Precio actualizado a ${format(suggested.value, cur.value)}`)
    open.value = false
  } catch (e) {
    void markapAlert.toast.error('No se pudo actualizar el precio', getApiErrorMessage(e))
  }
}

async function close() {
  if (step.value === 2 && bomDirty.value) {
    const ok = await markapAlert.confirmDanger({
      title: 'Cambios sin guardar',
      text: 'Hay cambios sin guardar en el BOM. Si cierra se perderán.',
      confirmText: 'Cerrar sin guardar',
    })
    if (!ok) return
  }
  open.value = false
}

// Al abrir: paso 1 (alta) o paso 2 (línea existente)
watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    submitted.value = false
    utilityTouched.value = false
    bomLoadedFor = ''
    activeTab.value = 'bom'
    if (props.lineId) {
      currentLineId.value = props.lineId
      step.value = 2
      utility.value = defaultUtility()
      // Misma ficha que la vez anterior: descarta borradores del BOM que no se guardaron
      if (furniture.value && furniture.value.id === furnitureId.value) {
        bomLoadedFor = furniture.value.id
        bomLines.value = bomDraftsFromDetail(furniture.value.bomLines)
        bomSnapshot.value = JSON.stringify(bomLines.value)
      }
      return
    }
    currentLineId.value = null
    step.value = 1
    Object.assign(form, {
      name: '',
      category: defaultCategory.value,
      dimensionsText: '',
      widthCm: '',
      depthCm: '',
      heightCm: '',
      finish: '',
      material: '',
      quantity: 1,
      unitPrice: '',
    })
  },
  { immediate: true },
)

const title = computed(() =>
  step.value === 1 ? 'Agregar mueble a medida' : `Costeo a medida · ${line.value?.description ?? ''}`,
)
</script>

<template>
  <BaseModal :model-value="open" :title="title" :size="step === 1 ? 'xl' : 'full'" persistent @update:model-value="(v) => (v ? (open = true) : close())">
    <!-- Paso 1 -->
    <form v-if="step === 1" id="produccion-linea-medida" class="space-y-5" novalidate @submit.prevent="createLine(true)">
      <FormSectionCard
        title="Mueble a medida"
        subtitle="Nombre y categoría de la ficha privada"
        help="Se crea una ficha propia de este mueble, aparte de los muebles estándar del catálogo, para poder costearlo con materiales, mano de obra y gastos."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.name" class="md:col-span-2" label="Nombre" required placeholder="Ej. Closet empotrado dormitorio" :error="err('name')" />
          <FormSelect v-model="form.category" :options="categoryOptions" label="Categoría" required :error="err('category')" />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Medidas y acabado" subtitle="Texto libre o ancho × fondo × alto en centímetros">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="form.dimensionsText"
            class="md:col-span-6"
            label="Medidas"
            help="Texto que sale impreso con la línea. Ej.: 240×60×250 cm. Ancho, fondo y alto son opcionales y van en centímetros."
            placeholder="Ej. 240×60×250 cm (o use los campos de abajo)"
          />
          <FormInput v-model="form.widthCm" class="md:col-span-2" type="number" min="0" step="any" label="Ancho (cm)" />
          <FormInput v-model="form.depthCm" class="md:col-span-2" type="number" min="0" step="any" label="Fondo (cm)" />
          <FormInput v-model="form.heightCm" class="md:col-span-2" type="number" min="0" step="any" label="Alto (cm)" />
          <FormInput v-model="form.material" class="md:col-span-3" label="Material" placeholder="Ej. Melamina 18 mm" />
          <FormInput v-model="form.finish" class="md:col-span-3" label="Acabado" placeholder="Ej. Laca mate blanco" />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Cantidad y precio" subtitle="Puede costear el mueble en el siguiente paso y usar el precio sugerido">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput v-model="form.quantity" type="number" min="0" step="any" label="Cantidad" required :error="err('quantity')" />
          <FormInput
            v-model="form.unitPrice"
            type="text"
            inputmode="decimal"
            :label="`Precio unitario (${cur})`"
            hint="Opcional"
            help="Si lo deja vacío, puede calcularlo en el siguiente paso con «Usar precio sugerido» o escribirlo después en la tabla."
            :error="err('unitPrice')"
          />
        </div>
      </FormSectionCard>
    </form>

    <!-- Paso 2 -->
    <div v-else>
      <LoadingState v-if="!line || loadingFurniture" class="py-16" />
      <div v-else class="grid items-start gap-6 xl:grid-cols-3">
        <div class="space-y-4 xl:col-span-2">
          <p class="text-sm text-gray-500 dark:text-gray-400">
            {{ line.furnitureCode }}<template v-if="line.dimensionsText"> · {{ line.dimensionsText }}</template>
            · costos en {{ baseCurrency }}
          </p>
          <BaseTabs v-model="activeTab" :tabs="TABS" />
          <div v-if="activeTab === 'bom'" class="space-y-3">
            <ProduccionFurnitureBomEditor v-model="bomLines" :costing-lines="costing?.lines.bom ?? []" :dirty="bomDirty" :can-write="true" />
            <div class="flex flex-wrap items-center justify-end gap-3">
              <span v-if="incompleteBom" class="text-theme-xs text-warning-600 dark:text-warning-500">
                {{ incompleteBom }} línea(s) incompleta(s).
              </span>
              <BaseButton variant="primary" icon="lucide:save" :disabled="!bomDirty" :loading="updateFurniture.isPending.value" @click="saveBom">
                Guardar BOM
              </BaseButton>
            </div>
          </div>
          <ProduccionManoObraTab v-else-if="activeTab === 'mano-obra'" :furniture-id="furnitureId" :can-write="true" />
          <ProduccionGastosTab v-else :furniture-id="furnitureId" :can-write="true" />
        </div>

        <div class="space-y-4">
          <FormInput
            :model-value="utility"
            type="number"
            min="0"
            step="any"
            label="Utilidad (%)"
            help="Porcentaje que se suma al costo para el precio sugerido. Ej.: 30 → precio = costo × 1.30."
            :error="utilityValid ? '' : 'Ingrese un % válido'"
            @update:model-value="(v: string | number) => { utility = v === '' ? '' : Number(v); utilityTouched = true }"
          />
          <p v-if="costingIsError" class="text-sm text-error-500">{{ getApiErrorMessage(costingError) }}</p>
          <ProduccionCostBreakdown
            v-else-if="costing"
            :breakdown="costing.breakdown"
            :utility-percent="Number(utility) || 0"
            :suggested-price="suggested"
            :currency="cur"
            :base-currency="baseCurrency"
          />
          <LoadingState v-else-if="loadingCosting" class="py-8" />
          <p v-if="!canPrice" class="rounded-lg bg-warning-50 px-3 py-2 text-xs text-warning-700 dark:bg-warning-500/15 dark:text-warning-400">
            El documento está en {{ cur }} sin tipo de cambio: se muestra el costo en {{ baseCurrency }}, sin precio sugerido.
          </p>
          <div class="rounded-lg border border-gray-200 px-3 py-2 text-sm dark:border-gray-800">
            <span class="text-gray-500 dark:text-gray-400">Precio actual de la línea:</span>
            <span class="ml-1 font-medium tabular-nums">{{ format(line.unitPrice, cur) }}</span>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="flex flex-wrap justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="close">{{ step === 1 ? 'Cancelar' : 'Cerrar' }}</BaseButton>
        <template v-if="step === 1">
          <BaseButton variant="outline" type="button" :loading="addPending" @click="createLine(false)">
            Guardar con precio directo
          </BaseButton>
          <BaseButton variant="primary" type="submit" form="produccion-linea-medida" icon="lucide:calculator" :loading="addPending">
            Continuar al costeo
          </BaseButton>
        </template>
        <span v-else :title="useSuggestedTitle">
          <BaseButton
            variant="primary"
            icon="lucide:check"
            :disabled="!!useSuggestedTitle"
            :loading="updatePending"
            @click="applySuggested"
          >
            Usar precio sugerido<template v-if="suggested != null"> ({{ format(suggested, cur) }})</template>
          </BaseButton>
        </span>
      </div>
    </template>
  </BaseModal>
</template>
