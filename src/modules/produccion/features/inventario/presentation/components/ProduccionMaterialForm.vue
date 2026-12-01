<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import {
  useProduccionMaterialCategoryOptions,
  useProduccionUnitOptions,
} from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import { useProduccionAllSuppliers } from '../../../compras/presentation/composables/useProduccionPurchases'
import type { CreateMaterialPayload, ProduccionMaterial } from '../../domain/inventory.types'
/**
 * ProduccionMaterialForm — ficha base de un material, mismo diseño que ClienteForm de Alquileres.
 * Un solo formulario para el alta y la edición (`modal`: secciones apiladas; `page`: secciones +
 * lateral con notas y acciones). El stock no se edita aquí: se ajusta con un movimiento.
 */

const props = withDefaults(
  defineProps<{
    initial?: ProduccionMaterial | null
    formId: string
    submitLabel?: string
    submitting?: boolean
    canWrite?: boolean
    /** `page`: muestra sus propios botones; `modal`: el contenedor pone el botón con `form`. */
    variant?: 'page' | 'modal'
  }>(),
  { initial: null, submitLabel: 'Guardar', submitting: false, canWrite: true, variant: 'modal' },
)
const emit = defineEmits<{ submit: [payload: CreateMaterialPayload]; cancel: [] }>()

const { baseCurrency } = useProduccionMoney()
const { options: categoryOptions, defaultCategory } = useProduccionMaterialCategoryOptions()
const { options: unitOptions, defaultUnit } = useProduccionUnitOptions()
const { data: suppliersRes } = useProduccionAllSuppliers(
  computed(() => ({ isActive: true })),
)
const supplierOptions = computed(() => [
  { value: '', label: 'Sin proveedor habitual' },
  ...(suppliersRes.value?.data ?? []).map((s) => ({ value: s.id, label: s.companyName })),
])

const form = reactive({
  code: '',
  name: '',
  category: '',
  unit: '',
  unitCost: 0 as number | '',
  minStockQty: 0 as number | '',
  defaultSupplierId: '',
  notes: '',
  isActive: true,
})
const touched = reactive({ submitted: false })
const isModal = computed(() => props.variant === 'modal')
const statusOptions = [
  { value: 'active', label: 'Activo' },
  { value: 'inactive', label: 'Inactivo' },
]
const statusModel = computed({
  get: () => (form.isActive ? 'active' : 'inactive'),
  set: (v: string) => {
    form.isActive = v !== 'inactive'
  },
})

function fill() {
  const m = props.initial
  form.code = m?.code ?? ''
  form.name = m?.name ?? ''
  form.category = m?.category ?? defaultCategory.value
  form.unit = m?.unit ?? defaultUnit.value
  form.unitCost = m?.unitCost ?? 0
  form.minStockQty = m?.minStockQty ?? 0
  form.defaultSupplierId = m?.defaultSupplierId ?? ''
  form.notes = m?.notes ?? ''
  form.isActive = m?.isActive ?? true
}
watch(() => props.initial, fill, { immediate: true })
watch(defaultCategory, (v) => {
  if (!form.category && v) form.category = v
})
watch(defaultUnit, (v) => {
  if (!form.unit && v) form.unit = v
})

const errors = computed(() => ({
  code: props.initial || form.code.trim() ? '' : 'Ingrese el código',
  name: form.name.trim() ? '' : 'Ingrese el nombre',
  category: form.category.trim() ? '' : 'Seleccione la categoría',
  unit: form.unit.trim() ? '' : 'Seleccione la unidad',
  unitCost: form.unitCost === '' || Number(form.unitCost) < 0 ? 'Ingrese un costo válido' : '',
  minStockQty:
    form.minStockQty === '' || Number(form.minStockQty) < 0 ? 'Ingrese un mínimo válido' : '',
}))
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

function onSubmit() {
  touched.submitted = true
  if (hasErrors.value || !props.canWrite) return
  emit('submit', {
    code: form.code.trim(),
    name: form.name.trim(),
    category: form.category.trim(),
    unit: form.unit.trim(),
    unitCost: Number(form.unitCost),
    minStockQty: Number(form.minStockQty),
    isActive: form.isActive,
    defaultSupplierId: form.defaultSupplierId || null,
    notes: form.notes.trim() || null,
  })
}
</script>

<template>
  <form
    :id="formId"
    :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div :class="isModal ? 'space-y-5' : 'space-y-6 xl:col-span-2'">
      <FormSectionCard title="Identificación" subtitle="Código, nombre, categoría, unidad y estado">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormInput
            v-model="form.code"
            label="Código"
            required
            placeholder="MAT-001"
            :disabled="!!initial"
            help="Código corto para buscar el material. Se fija al crearlo y luego no se puede cambiar."
            :error="err('code')"
          />
          <FormInput
            v-model="form.name"
            class="md:col-span-3"
            label="Nombre"
            required
            placeholder="Melamina blanca 18 mm"
            :error="err('name')"
          />
          <FormSelect
            v-model="form.category"
            class="md:col-span-2"
            :options="categoryOptions"
            label="Categoría"
            required
            :error="err('category')"
          />
          <FormSelect
            v-model="form.unit"
            :options="unitOptions"
            label="Unidad"
            required
            help="Cómo se cuenta el stock de este material (ej. plancha, unidad, metro). Las cantidades de compras y movimientos van en esta unidad."
            :error="err('unit')"
          />
          <FormSelect v-model="statusModel" :options="statusOptions" label="Estado" help="Un material inactivo deja de aparecer al registrar movimientos y compras, pero conserva su historial." />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Costo y abastecimiento" subtitle="Costo de referencia, stock mínimo y proveedor habitual">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormInput
            v-model="form.unitCost"
            type="number"
            min="0"
            step="0.01"
            :label="`Costo de referencia (${baseCurrency})`"
            help="Costo por unidad que se usa mientras no haya compras recibidas. Después manda el costo promedio, que se actualiza con cada compra."
            :error="err('unitCost')"
          />
          <FormInput
            v-model="form.minStockQty"
            type="number"
            min="0"
            step="0.01"
            label="Stock mínimo"
            help="Cuando el stock baje de esta cantidad, el material aparece como «Bajo mínimo» para reponerlo. Ej.: mínimo 10 planchas."
            :error="err('minStockQty')"
          />
          <FormSelect
            v-model="form.defaultSupplierId"
            class="md:col-span-2"
            :options="supplierOptions"
            label="Proveedor habitual"
            help="Proveedor al que se le compra normalmente. Aparece como «Habitual» en el detalle del material."
          />
        </div>
      </FormSectionCard>
    </div>

    <FormTextarea v-if="isModal" v-model="form.notes" label="Notas" :rows="3" placeholder="Medidas, marca, observaciones de uso..." />

    <aside v-else class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard title="Notas" subtitle="Observaciones internas sobre el material">
        <FormTextarea v-model="form.notes" :rows="5" placeholder="Medidas, marca, observaciones de uso..." />
      </FormSectionCard>
      <div
        class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
      >
        <BaseButton
          v-if="canWrite"
          type="submit"
          variant="primary"
          icon="lucide:save"
          block
          :loading="submitting"
          loading-text="Guardando..."
        >
          {{ submitLabel }}
        </BaseButton>
        <BaseButton variant="outline" type="button" block @click="emit('cancel')">
          Cancelar
        </BaseButton>
        <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los campos con <span class="text-error-500">*</span> son obligatorios
        </p>
      </div>
    </aside>
  </form>
</template>
