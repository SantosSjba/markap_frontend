<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { produccionInventoryRepositoryKey } from '../../../inventario/application/ports/inventory.port'
import { produccionInventoryKeys } from '../../../inventario/presentation/composables/useProduccionInventory'
import { useProduccionUnitOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import { useProduccionConfigBootstrap } from '../../../configuracion/presentation/composables/useProduccionConfig'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { newBomKey, type BomLineDraft } from '../bom-draft'
import type { FurnitureCostingBomLine } from '../../domain/catalog.types'
/**
 * ProduccionFurnitureBomEditor — lista de materiales del mueble.
 * El material se elige del almacén (costo promedio y stock a la vista); una línea libre queda
 * marcada «Sin vínculo a almacén» y se puede vincular después.
 */

const props = withDefaults(
  defineProps<{
    /** Subtotales y costos efectivos del costeo; solo se usan si el BOM no tiene cambios sin guardar. */
    costingLines?: FurnitureCostingBomLine[]
    dirty?: boolean
    canWrite?: boolean
  }>(),
  { costingLines: () => [], dirty: false, canWrite: true },
)

const lines = defineModel<BomLineDraft[]>({ required: true })
const { options: unitOptions, defaultUnit } = useProduccionUnitOptions()
const { format } = useProduccionMoney()
const { data: config } = useProduccionConfigBootstrap()
const wastePlaceholder = computed(() => `${config.value?.settings.woodWastePercent ?? 10} (cat.)`)
/** Ayudas: solo en la primera línea para no repetir el «?» en cada fila. */
const HELP = computed(() => ({
  quantity: 'Cantidad para fabricar UN mueble, en la unidad del material. Ej.: 1.5 planchas o 4 und.',
  waste: `Material extra que se pierde al cortar. Vacío: se usa el ${config.value?.settings.woodWastePercent ?? 10} % de Configuración, solo en categorías que lo aplican (ej. tableros).`,
  unitCost: 'Costo por unidad escrito a mano. Una línea libre no sigue el costo promedio del almacén.',
  subtotal: 'Cantidad efectiva × costo unitario. Cantidad efectiva = cantidad + % desperdicio.',
}))

const inventoryRepo = useService(produccionInventoryRepositoryKey)
const { data: materials, isLoading: loadingMaterials } = useQuery({
  queryKey: [...produccionInventoryKeys.all, 'bom-material-options'],
  queryFn: () =>
    fetchAllPages((page, limit) => inventoryRepo.listMaterials({ page, limit, isActive: true }), 100),
  staleTime: 60_000,
})

const materialById = computed(() => new Map((materials.value ?? []).map((m) => [m.id, m])))
const materialCost = (m: { avgUnitCost?: number; unitCost: number }) =>
  m.avgUnitCost && m.avgUnitCost > 0 ? m.avgUnitCost : m.unitCost
const materialOptions = computed(() =>
  (materials.value ?? []).map((m) => ({
    value: m.id,
    label: `${m.code} · ${m.name}`,
    description: `${m.unit} · costo ${format(materialCost(m))} · stock ${m.currentStock}`,
  })),
)

const costingByKey = computed(() => new Map(props.costingLines.map((l) => [l.id, l])))
/** Líneas libres en proceso de vincularse (muestran el combobox en lugar del nombre). */
const linkingKeys = ref(new Set<string>())

function addLine(free: boolean) {
  lines.value = [
    ...lines.value,
    {
      key: newBomKey(),
      free,
      materialId: '',
      materialName: '',
      unit: defaultUnit.value,
      quantity: 1,
      wastePercent: '',
      unitCost: '',
      notes: '',
    },
  ]
}

function removeLine(key: string) {
  lines.value = lines.value.filter((l) => l.key !== key)
  linkingKeys.value.delete(key)
}

function startLinking(key: string) {
  linkingKeys.value = new Set([...linkingKeys.value, key])
}

function cancelLinking(key: string) {
  const next = new Set(linkingKeys.value)
  next.delete(key)
  linkingKeys.value = next
}

function selectMaterial(line: BomLineDraft, materialId: string) {
  const m = materialById.value.get(materialId)
  line.materialId = materialId
  line.free = false
  if (m) {
    line.materialName = m.name
    line.unit = m.unit
    line.unitCost = materialCost(m)
  }
  cancelLinking(line.key)
}

function linkedInfo(line: BomLineDraft): string {
  const m = materialById.value.get(line.materialId)
  if (!m) return ''
  return `${m.unit} · costo ${format(materialCost(m))} · stock ${m.currentStock}`
}

function lineSubtotal(line: BomLineDraft): number | null {
  const costed = !props.dirty ? costingByKey.value.get(line.key) : undefined
  if (costed) return costed.subtotal
  const qty = Number(line.quantity)
  const cost = Number(line.unitCost)
  if (!Number.isFinite(qty) || !Number.isFinite(cost) || line.unitCost === '') return null
  const waste = line.wastePercent === '' ? 0 : Number(line.wastePercent)
  return Math.round(qty * (1 + waste / 100) * cost * 100) / 100
}

const unlinkedCount = computed(() => lines.value.filter((l) => l.free).length)
</script>

<template>
  <BaseCard class="block space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div class="min-w-0">
        <p class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Lista de materiales (BOM)
          <HelpTooltip
            :size="14"
            width="w-72"
            text="El BOM es la lista de materiales para fabricar un mueble. Sirve para calcular su costo y se copia a cada OT nueva (× la cantidad a fabricar)."
          />
        </p>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          Elija los materiales del almacén: el costo se toma de su costo promedio.
          <span v-if="unlinkedCount" class="text-warning-600 dark:text-warning-500">
            {{ unlinkedCount }} línea(s) sin vínculo a almacén.
          </span>
        </p>
      </div>
      <div v-if="canWrite" class="flex flex-wrap gap-2">
        <BaseButton variant="outline" size="sm" type="button" icon="lucide:plus" class="flex-1 sm:flex-none" @click="addLine(false)">
          Agregar material
        </BaseButton>
        <BaseButton
          variant="ghost"
          size="sm"
          type="button"
          class="flex-1 sm:flex-none"
          title="Material que no está en el almacén: escribe nombre, unidad y costo a mano. No se puede consumir en las OT."
          @click="addLine(true)"
        >
          Línea libre
        </BaseButton>
      </div>
    </div>

    <p v-if="!lines.length" class="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
      Sin materiales definidos. Agregue líneas para calcular el costo del mueble.
    </p>

    <div v-else class="space-y-3">
      <div
        v-for="(line, idx) in lines"
        :key="line.key"
        class="grid grid-cols-1 items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:grid-cols-3 xl:grid-cols-12 dark:border-gray-800 dark:bg-gray-900"
      >
        <div class="sm:col-span-3 xl:col-span-5">
          <FormCombobox
            v-if="!line.free || linkingKeys.has(line.key)"
            :model-value="line.materialId"
            :options="materialOptions"
            :loading="loadingMaterials"
            :disabled="!canWrite"
            :label="`${idx + 1}. Material`"
            placeholder="Buscar material del almacén…"
            @update:model-value="selectMaterial(line, $event)"
          />
          <FormInput
            v-else
            v-model="line.materialName"
            :disabled="!canWrite"
            :label="`${idx + 1}. Material (libre)`"
            placeholder="Ej. Melamina 15mm"
          />
          <p v-if="!line.free && linkedInfo(line)" class="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
            {{ linkedInfo(line) }}
          </p>
          <div v-if="line.free" class="mt-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="warning">Sin vínculo a almacén</Badge>
            <BaseButton
              v-if="canWrite && !linkingKeys.has(line.key)"
              variant="link"
              size="sm"
              type="button"
              @click="startLinking(line.key)"
            >
              Vincular
            </BaseButton>
            <BaseButton
              v-else-if="canWrite"
              variant="link"
              size="sm"
              type="button"
              @click="cancelLinking(line.key)"
            >
              Cancelar vínculo
            </BaseButton>
          </div>
        </div>

        <div class="xl:col-span-2">
          <FormInput
            v-model="line.quantity"
            type="number"
            min="0"
            step="any"
            label="Cantidad"
            :help="idx === 0 ? HELP.quantity : undefined"
            :disabled="!canWrite"
          />
        </div>
        <div class="xl:col-span-2">
          <FormSelect
            v-if="line.free"
            v-model="line.unit"
            :options="unitOptions"
            label="Unidad"
            :disabled="!canWrite"
          />
          <FormInput v-else :model-value="line.unit" label="Unidad" disabled />
        </div>
        <div class="xl:col-span-2">
          <FormInput
            v-model="line.wastePercent"
            type="number"
            min="0"
            step="any"
            label="% desperdicio"
            :help="idx === 0 ? HELP.waste : undefined"
            :placeholder="wastePlaceholder"
            :disabled="!canWrite"
          />
        </div>
        <div class="flex items-center justify-end sm:col-span-3 xl:col-span-1 xl:pt-7">
          <IconButton v-if="canWrite" icon="lucide:trash-2" label="Quitar línea" danger @click="removeLine(line.key)" />
        </div>

        <div class="grid grid-cols-1 gap-3 sm:col-span-3 sm:grid-cols-6 xl:col-span-12 xl:grid-cols-12">
          <div v-if="line.free" class="sm:col-span-2 xl:col-span-3">
            <FormInput
              v-model="line.unitCost"
              type="number"
              min="0"
              step="any"
              label="Costo unitario"
              :help="HELP.unitCost"
              placeholder="Opcional"
              :disabled="!canWrite"
            />
          </div>
          <div :class="line.free ? 'sm:col-span-4 xl:col-span-7' : 'sm:col-span-6 xl:col-span-10'">
            <FormInput v-model="line.notes" label="Notas" placeholder="Opcional" :disabled="!canWrite" />
          </div>
          <div class="flex items-center justify-end whitespace-nowrap text-sm sm:col-span-6 xl:col-span-2 xl:pt-7">
            <span class="mr-2 inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
              Subtotal
              <HelpTooltip v-if="idx === 0" :text="HELP.subtotal" :size="13" width="w-64" align="end" />
            </span>
            <span class="font-medium tabular-nums text-gray-800 dark:text-white/90">
              {{ lineSubtotal(line) == null ? '—' : format(lineSubtotal(line)) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
