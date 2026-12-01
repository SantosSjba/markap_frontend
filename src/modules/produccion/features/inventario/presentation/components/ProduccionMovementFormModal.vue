<script setup lang="ts">
import { computed, reactive, useId, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useMovementMutations, useProduccionAllMaterials } from '../composables/useProduccionInventory'
import { formatQty } from '../labels'
/**
 * ProduccionMovementFormModal — «Ingreso», «Salida» manual o «Ajuste» (stock final contado),
 * elegidos con tarjetas; `mode` define la opción inicial. El backend permite stock negativo y
 * responde con `warnings` (la mutación los muestra como aviso).
 */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{ mode: 'adjust' | 'manual'; materialId?: string }>(),
  { materialId: '' },
)

const { canWrite } = useApplicationAccess('produccion')
const { baseCurrency } = useProduccionMoney()
const mutation = useMovementMutations()
const formId = `produccion-movement-form-${useId()}`
const { data: materialsRes } = useProduccionAllMaterials(
  computed(() => ({ isActive: true })),
)
const materials = computed(() => materialsRes.value?.data ?? [])
const materialOptions = computed(() =>
  materials.value.map((m) => ({ value: m.id, label: `${m.code} — ${m.name}` })),
)

type MovementKind = 'IN' | 'OUT' | 'ADJUST'
const KIND_OPTIONS = [
  { value: 'IN', label: 'Ingreso', description: 'Entra material al almacén', icon: 'lucide:arrow-down-to-line' },
  { value: 'OUT', label: 'Salida', description: 'Sale material del almacén', icon: 'lucide:arrow-up-from-line' },
  { value: 'ADJUST', label: 'Ajuste', description: 'Stock final según conteo', icon: 'lucide:scale' },
]

const form = reactive({
  materialId: '',
  type: 'IN' as MovementKind,
  quantity: '' as number | '',
  unitCost: '' as number | '',
  reference: '',
  notes: '',
})
const touched = reactive({ submitted: false })

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    touched.submitted = false
    form.materialId = props.materialId
    form.type = props.mode === 'adjust' ? 'ADJUST' : 'IN'
    form.quantity = ''
    form.unitCost = ''
    form.reference = ''
    form.notes = ''
  },
  { immediate: true },
)

const selected = computed(() => materials.value.find((m) => m.id === form.materialId))
const isAdjust = computed(() => form.type === 'ADJUST')
const title = computed(() => (props.mode === 'adjust' ? 'Ajuste de inventario' : 'Movimiento manual'))
const diff = computed(() =>
  isAdjust.value && selected.value && form.quantity !== ''
    ? Number(form.quantity) - selected.value.currentStock
    : null,
)
const errors = computed(() => ({
  materialId: form.materialId ? '' : 'Seleccione el material',
  quantity:
    form.quantity === '' || Number(form.quantity) < 0 || (!isAdjust.value && Number(form.quantity) <= 0)
      ? isAdjust.value
        ? 'Ingrese el stock contado (0 o más)'
        : 'Ingrese una cantidad mayor a 0'
      : '',
  unitCost: form.unitCost !== '' && Number(form.unitCost) < 0 ? 'Costo inválido' : '',
}))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

async function onSubmit() {
  touched.submitted = true
  if (Object.values(errors.value).some(Boolean) || !canWrite.value) return
  try {
    await mutation.mutateAsync({
      materialId: form.materialId,
      movementType: form.type,
      quantity: Number(form.quantity),
      unitCost: !isAdjust.value && form.type === 'IN' && form.unitCost !== '' ? Number(form.unitCost) : undefined,
      reference: form.reference.trim() || null,
      notes: form.notes.trim() || null,
    })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="title" size="lg" persistent>
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="onSubmit">
      <OptionCardGroup
        :model-value="form.type"
        label="Tipo de movimiento"
        help="Ingreso suma al stock, Salida resta y Ajuste lo reemplaza por lo que contó. Las compras recibidas y los consumos de OT se registran solos."
        :columns="3"
        :options="KIND_OPTIONS"
        @update:model-value="form.type = $event as MovementKind"
      />
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div class="md:col-span-2">
          <FormSelect
            v-model="form.materialId"
            label="Material"
            required
            :options="materialOptions"
            :error="err('materialId')"
          />
          <p v-if="selected" class="mt-1.5 text-theme-xs text-gray-500 dark:text-gray-400">
            Stock actual: <span class="font-medium text-gray-800 dark:text-white/90">{{ formatQty(selected.currentStock, selected.unit) }}</span>
            · Costo promedio: {{ selected.avgUnitCost }} {{ baseCurrency }}
          </p>
        </div>
        <FormInput
          v-model="form.quantity"
          type="number"
          min="0"
          step="0.0001"
          required
          :class="!isAdjust && form.type === 'IN' ? '' : 'md:col-span-2'"
          :label="isAdjust ? 'Stock contado (cantidad final)' : 'Cantidad'"
          :help="
            isAdjust
              ? 'Escriba cuánto hay físicamente en el almacén. El sistema calcula la diferencia con el stock actual.'
              : 'En la unidad del material. Una salida mayor al stock se permite, pero deja el stock en negativo y verá un aviso.'
          "
          :hint="isAdjust && diff != null ? `Diferencia: ${diff > 0 ? '+' : ''}${formatQty(diff, selected?.unit)}` : undefined"
          :error="err('quantity')"
        />
        <FormInput
          v-if="!isAdjust && form.type === 'IN'"
          v-model="form.unitCost"
          type="number"
          min="0"
          step="0.01"
          :label="`Costo unitario en ${baseCurrency} (opcional)`"
          help="Precio pagado por unidad. Si lo indica, se recalcula el costo promedio del material; si lo deja vacío, el promedio no cambia."
          :error="err('unitCost')"
        />
        <FormInput v-model="form.reference" class="md:col-span-2" label="Referencia" placeholder="Guía, conteo, motivo…" help="Dato para ubicar el movimiento después: n.° de guía, fecha del conteo o el motivo." />
        <FormTextarea v-model="form.notes" class="md:col-span-2" label="Notas" :rows="2" />
      </div>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          v-if="canWrite"
          type="submit"
          :form="formId"
          variant="primary"
          icon="lucide:save"
          :loading="mutation.isPending.value"
          loading-text="Guardando..."
        >
          {{ isAdjust ? 'Registrar ajuste' : 'Registrar' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
