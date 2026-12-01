<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { formatDateTime } from '@shared/utils/formatters'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { produccionInventoryRepositoryKey } from '../../../inventario/application/ports/inventory.port'
import { produccionInventoryKeys } from '../../../inventario/presentation/composables/useProduccionInventory'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import {
  canRegisterWork,
  canReturnMaterials,
  isWorkOrderOpen,
  parseQty,
  returnableMaterials,
  WORK_DISABLED_HINT,
} from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail, ProduccionWorkOrderMaterialLine } from '../../domain/work-orders.types'
import { formatQty } from '../labels'
import ProduccionOtConsumoModal from './ProduccionOtConsumoModal.vue'
import ProduccionOtDevolucionModal from './ProduccionOtDevolucionModal.vue'
/**
 * Pestaña Materiales: lista de materiales propia de la OT (copiada del BOM; editable con la OT abierta),
 * planificado vs consumido, «Proponer consumo» (solo en proceso), devoluciones e historial de consumos.
 */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; canWrite: boolean }>()
const returnOpen = defineModel<boolean>('returnOpen', { default: false })

const { format, baseCurrency } = useProduccionMoney()
const m = useWorkOrderMutations()

const wo = computed(() => props.workOrder)
const editable = computed(() => props.canWrite && isWorkOrderOpen(wo.value.status))
const canConsume = computed(() => canRegisterWork(wo.value.status))
const returnable = computed(() => returnableMaterials(wo.value.consumptions))
const canReturn = computed(() => props.canWrite && canReturnMaterials(wo.value.status) && returnable.value.length > 0)
const lines = computed(() => [...wo.value.materialLines].sort((a, b) => a.sortOrder - b.sortOrder))
const consumptions = computed(() => [...wo.value.consumptions].sort((a, b) => b.consumedAt.localeCompare(a.consumedAt)))
const estTotal = computed(() => Math.round(lines.value.reduce((s, l) => s + l.estTotal, 0) * 100) / 100)
const consumedTotal = computed(() => Math.round(wo.value.consumptions.reduce((s, c) => s + c.totalCost, 0) * 100) / 100)

const consumeOpen = ref(false)

// ── Línea de materiales (alta / edición) ─────────────────────────────────
const inventoryRepo = useService(produccionInventoryRepositoryKey)
const lineOpen = ref(false)
const { data: materials, isPending: loadingMaterials } = useQuery({
  queryKey: [...produccionInventoryKeys.all, 'work-order-material-options'],
  queryFn: () => fetchAllPages((page, limit) => inventoryRepo.listMaterials({ page, limit, isActive: true }), 100),
  enabled: lineOpen,
  staleTime: 60_000,
})
const materialOptions = computed(() => [
  { value: '', label: 'Sin material del almacén (manual)' },
  ...(materials.value ?? []).map((x) => ({ value: x.id, label: `${x.code} · ${x.name}`, description: `${x.unit} · disp. ${formatQty(x.available)}` })),
])

const editing = ref<ProduccionWorkOrderMaterialLine | null>(null)
const form = reactive({ materialId: '', description: '', unit: '', plannedQty: '', estUnitCost: '' })
const submitted = ref(false)
function openLine(l: ProduccionWorkOrderMaterialLine | null) {
  editing.value = l
  form.materialId = l?.materialId ?? ''
  form.description = l?.description ?? ''
  form.unit = l?.unit ?? ''
  form.plannedQty = l ? String(l.plannedQty) : ''
  form.estUnitCost = l ? String(l.estUnitCost) : ''
  submitted.value = false
  lineOpen.value = true
}
watch(
  () => form.materialId,
  (id, prev) => {
    if (!lineOpen.value || id === prev || !id || id === editing.value?.materialId) return
    const mat = materials.value?.find((x) => x.id === id)
    if (!mat) return
    form.description = mat.name
    form.unit = mat.unit
    form.estUnitCost = String(mat.avgUnitCost)
  },
)
/**
 * «Usar costo del material»: el PATCH ignora `estUnitCost: null` (no lo restablece), así que se
 * envía explícitamente el costo promedio vigente del material.
 */
const selectedMaterial = computed(() => (form.materialId ? (materials.value?.find((x) => x.id === form.materialId) ?? null) : null))
function useMaterialCost() {
  if (selectedMaterial.value) form.estUnitCost = String(selectedMaterial.value.avgUnitCost)
}
const lockedMaterial = computed(() => (editing.value?.consumedQty ?? 0) > 0)
const planned = computed(() => parseQty(form.plannedQty))
const cost = computed(() => parseQty(form.estUnitCost))
const errors = computed(() => ({
  // Al editar, la descripción es obligatoria (el backend rechaza vaciarla); al crear, solo sin material
  description: (editing.value || !form.materialId) && !form.description.trim() ? 'Ingrese la descripción' : '',
  plannedQty: !(planned.value != null && planned.value > 0)
    ? 'Ingrese una cantidad mayor a 0'
    : editing.value && planned.value < editing.value.consumedQty
      ? `No puede ser menor a lo consumido (${formatQty(editing.value.consumedQty)})`
      : '',
  estUnitCost: form.estUnitCost.trim() !== '' && !(cost.value != null && cost.value >= 0) ? 'Costo inválido' : '',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function saveLine() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const payload = {
    ...(lockedMaterial.value ? {} : { materialId: form.materialId || null }),
    // Vacíos no se envían: en el alta toman los del material; en la edición se conserva lo anterior
    ...(form.description.trim() ? { description: form.description.trim() } : {}),
    ...(form.unit.trim() ? { unit: form.unit.trim() } : {}),
    plannedQty: Math.round(planned.value! * 10000) / 10000,
    ...(form.estUnitCost.trim() !== '' ? { estUnitCost: cost.value } : {}),
  }
  try {
    await m.saveMaterialLine.mutateAsync({ id: wo.value.id, lineId: editing.value?.id ?? null, payload })
    lineOpen.value = false
  } catch {
    void 0
  }
}

async function removeLine(l: ProduccionWorkOrderMaterialLine) {
  const ok = await markapAlert.confirmDanger({ title: '¿Quitar material de la OT?', text: l.description, confirmText: 'Quitar' })
  if (!ok) return
  try {
    await m.deleteMaterialLine.mutateAsync({ id: wo.value.id, lineId: l.id })
  } catch {
    void 0
  }
}

const lineActions = (l: ProduccionWorkOrderMaterialLine) => [
  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openLine(l) },
  ...(l.consumedQty > 0 ? [] : [{ label: 'Quitar', icon: 'lucide:trash-2', onClick: () => void removeLine(l) }]),
]

/** Ayuda de las columnas con términos del taller (patrón de Interiorismo). */
const COLUMN_HELP = {
  planned: 'Cantidad que se calculó usar para fabricar la OT (lista de materiales × cantidad de muebles).',
  consumed: 'Lo que ya salió del almacén para esta OT, descontando las devoluciones.',
  pending: 'Planificado − consumido: lo que falta sacar del almacén. «Proponer consumo» lo usa como cantidad sugerida.',
  estCost: 'Costo por unidad que usa esta lista hoy. No es el estimado congelado al crear la OT (ese está en la pestaña Costos).',
  estTotal: 'Planificado × costo est. actual.',
  kind: 'Consumo: el material salió del almacén para la OT. Devolución: material que sobró y volvió al almacén (resta al costo real).',
  unitCost: 'Costo promedio del material en el almacén en el momento del movimiento.',
}

const th = 'whitespace-nowrap px-4 py-2.5 text-left text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400'
const td = 'px-4 py-2.5 text-sm'
</script>

<template>
  <div class="space-y-6">
    <BaseCard padding="none" class="block overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center dark:border-gray-800">
        <div class="min-w-0 flex-1">
          <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
            Lista de materiales de la OT
            <HelpTooltip
              :size="14"
              width="w-72"
              text="Materiales que necesita esta OT. Se copió del BOM (lista de materiales del mueble) al crearla; cambiar el catálogo después no la afecta. Se edita mientras la OT esté pendiente o en proceso."
            />
          </h3>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Costo est. actual en {{ baseCurrency }}: {{ format(estTotal) }}.
          </p>
          <p v-if="canWrite && !canConsume" class="mt-0.5 text-xs text-warning-600 dark:text-warning-500">
            Consumir materiales: {{ WORK_DISABLED_HINT.toLowerCase() }}.
          </p>
        </div>
        <div v-if="canWrite" class="flex flex-wrap gap-2">
          <BaseButton v-if="editable" variant="outline" size="sm" icon="lucide:plus" class="flex-1 sm:flex-none" @click="openLine(null)">Agregar material</BaseButton>
          <BaseButton v-if="canReturn" variant="outline" size="sm" icon="lucide:undo-2" class="flex-1 sm:flex-none" @click="returnOpen = true">Devolver materiales</BaseButton>
          <span class="flex flex-1 sm:flex-none" :title="canConsume ? undefined : WORK_DISABLED_HINT">
            <BaseButton variant="primary" size="sm" icon="lucide:package-minus" class="w-full sm:w-auto" :disabled="!canConsume || !lines.length" @click="consumeOpen = true">
              Proponer consumo
            </BaseButton>
          </span>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full">
          <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
            <tr>
              <th :class="th">Material</th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Planificado <HelpTooltip :text="COLUMN_HELP.planned" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Consumido <HelpTooltip :text="COLUMN_HELP.consumed" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Pendiente <HelpTooltip :text="COLUMN_HELP.pending" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Costo est. actual <HelpTooltip :text="COLUMN_HELP.estCost" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Total est. <HelpTooltip :text="COLUMN_HELP.estTotal" :size="13" width="w-64" align="end" /></span>
              </th>
              <th v-if="editable" :class="[th, 'w-12']" />
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="l in lines" :key="l.id">
              <td :class="td">
                <span class="font-medium text-gray-800 dark:text-white/90">{{ l.description }}</span>
                <span class="block text-xs text-gray-500">
                  {{ l.materialCode ?? 'Sin material del almacén' }} · {{ l.unit }}
                </span>
              </td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ formatQty(l.plannedQty) }}</td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ formatQty(l.consumedQty) }}</td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums', l.pendingQty > 0 ? 'text-gray-800 dark:text-white/90' : 'text-gray-400']">
                {{ formatQty(l.pendingQty) }}
              </td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(l.estUnitCost) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(l.estTotal) }}</td>
              <td v-if="editable" :class="[td, 'text-right']">
                <ActionsDropdown :items="lineActions(l)" />
              </td>
            </tr>
            <tr v-if="!lines.length">
              <td :colspan="editable ? 7 : 6" class="px-4 py-12 text-center text-sm text-gray-400">La OT no tiene materiales.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <BaseCard padding="none" class="block overflow-hidden">
      <div class="border-b border-gray-100 px-5 py-4 dark:border-gray-800">
        <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Consumos y devoluciones
          <HelpTooltip
            :size="14"
            width="w-72"
            text="Historial de salidas del almacén hacia la OT y de lo devuelto. El neto (consumos − devoluciones) es el costo real de materiales."
          />
        </h3>
        <p class="text-xs text-gray-500 dark:text-gray-400">Valorizados al costo promedio del material al momento. Neto: {{ format(consumedTotal) }}.</p>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full">
          <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
            <tr>
              <th :class="th">Fecha</th>
              <th :class="th">Material</th>
              <th :class="th">
                <span class="inline-flex items-center gap-1">Tipo <HelpTooltip :text="COLUMN_HELP.kind" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">Cantidad</th>
              <th :class="[th, 'text-right']">
                <span class="inline-flex items-center gap-1">Costo unit. <HelpTooltip :text="COLUMN_HELP.unitCost" :size="13" width="w-64" /></span>
              </th>
              <th :class="[th, 'text-right']">Total</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="c in consumptions" :key="c.id">
              <td :class="[td, 'whitespace-nowrap text-gray-600 dark:text-gray-400']">{{ formatDateTime(c.consumedAt) }}</td>
              <td :class="td">
                <span class="text-gray-800 dark:text-white/90">{{ c.materialName }}</span>
                <span class="block text-xs text-gray-500">{{ c.materialCode }}<template v-if="c.notes"> · {{ c.notes }}</template></span>
              </td>
              <td :class="td">
                <Badge :variant="c.kind === 'RETURN' ? 'warning' : 'info'">{{ c.kind === 'RETURN' ? 'Devolución' : 'Consumo' }}</Badge>
              </td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ formatQty(c.quantity) }} {{ c.unit }}</td>
              <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(c.unitCost) }}</td>
              <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(c.totalCost) }}</td>
            </tr>
            <tr v-if="!consumptions.length">
              <td colspan="6" class="px-4 py-10 text-center text-sm text-gray-400">Aún no hay consumos.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <BaseModal v-model="lineOpen" :title="editing ? 'Editar material' : 'Agregar material'" size="lg" persistent>
      <form id="produccion-ot-material-form" class="space-y-4" novalidate @submit.prevent="saveLine">
        <FormCombobox
          v-model="form.materialId"
          label="Material del almacén"
          help="Elija el material para poder descontarlo del almacén. «Sin material del almacén» sirve para algo que se compra aparte, pero no se puede consumir."
          :options="materialOptions"
          :loading="loadingMaterials"
          :disabled="lockedMaterial"
          placeholder="Buscar material…"
        />
        <p v-if="lockedMaterial" class="-mt-2 text-xs text-gray-500">La línea ya tiene consumos: no se puede cambiar el material.</p>
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormInput v-model="form.description" class="md:col-span-3" label="Descripción" :required="!!editing || !form.materialId" :error="err('description')" />
          <FormInput v-model="form.unit" label="Unidad" placeholder="und" help="Unidad de medida: und, m, m², plancha… Si elige un material, se usa la suya." />
          <FormInput v-model="form.plannedQty" class="md:col-span-2" type="text" inputmode="decimal" label="Cantidad planificada"
            required
            help="Cuánto se piensa usar en toda la OT, en la unidad indicada. No puede ser menor a lo ya consumido."
            :error="err('plannedQty')"
          />
          <FormInput
            v-model="form.estUnitCost"
            class="md:col-span-2"
            type="text"
            inputmode="decimal"
            :label="`Costo unitario est. (${baseCurrency})`"
            help="Costo por unidad para estimar. Por defecto es el costo promedio del material en el almacén; puede cambiarlo."
            :hint="editing ? 'Vacío: se conserva el costo actual' : 'Vacío: costo promedio del material'"
            :error="err('estUnitCost')"
          />
        </div>
        <div v-if="selectedMaterial" class="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span>Costo promedio actual del material: {{ format(selectedMaterial.avgUnitCost) }}</span>
          <BaseButton variant="link" size="sm" type="button" @click="useMaterialCost">Usar costo del material</BaseButton>
        </div>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="lineOpen = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-ot-material-form" variant="primary" icon="lucide:save" :loading="m.saveMaterialLine.isPending.value">
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>

    <ProduccionOtConsumoModal v-model:open="consumeOpen" :work-order-id="wo.id" :material-lines="wo.materialLines" />
    <ProduccionOtDevolucionModal v-model:open="returnOpen" :work-order="wo" />
  </div>
</template>
