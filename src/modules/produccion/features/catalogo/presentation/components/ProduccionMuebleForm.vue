<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import type { CurrencyCode } from '@shared/utils/money'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { formatDimensions } from '../labels'
import { useProduccionFurnitureCategoryOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import type {
  CreateProduccionFurniturePayload,
  ProduccionFurnitureDetail,
} from '../../domain/catalog.types'
/**
 * ProduccionMuebleForm — ficha base de un mueble (sin BOM), mismo diseño que ClienteForm de
 * Alquileres. Un solo formulario para el alta (página o modal) y para la edición en la pestaña
 * «Resumen» (`inline`: solo las secciones; el contenedor pone el botón con `form`).
 * El código es opcional en el alta: si se deja vacío lo genera el backend (MUE-<CAT>-nnnn).
 */

const props = withDefaults(
  defineProps<{
    initial?: ProduccionFurnitureDetail | null
    formId: string
    submitLabel?: string
    submitting?: boolean
    canWrite?: boolean
    /** `page`: muestra sus propios botones; `modal`/`inline`: el contenedor pone el botón con `form`. */
    variant?: 'page' | 'modal' | 'inline'
  }>(),
  { initial: null, submitLabel: 'Guardar', submitting: false, canWrite: true, variant: 'page' },
)

const emit = defineEmits<{
  submit: [payload: CreateProduccionFurniturePayload]
  cancel: []
}>()

const { options: categoryOptions, defaultCategory } = useProduccionFurnitureCategoryOptions()
const { options: currencyOptions } = useCurrencyCatalog()
const statusOptions = [
  { value: 'active', label: 'Activo en catálogo' },
  { value: 'inactive', label: 'Inactivo' },
]
const { format, baseCurrency } = useProduccionMoney()
const isPage = computed(() => props.variant === 'page')

const form = reactive({
  code: '',
  name: '',
  category: '',
  referencePrice: '' as number | '',
  referencePriceCurrency: '' as string,
  description: '',
  widthCm: '' as number | '',
  depthCm: '' as number | '',
  heightCm: '' as number | '',
  material: '',
  finish: '',
  technicalSheetUrl: '',
  notes: '',
  imageUrlsRaw: '',
  isActive: true,
})
const touched = reactive({ submitted: false })
// Mueble nuevo: la moneda sigue a la moneda base mientras el usuario no la cambie (llega con la config).
watch(baseCurrency, (base, prev) => {
  if (!props.initial && (!form.referencePriceCurrency || form.referencePriceCurrency === prev))
    form.referencePriceCurrency = base
})

function fill() {
  const d = props.initial
  form.code = d?.code ?? ''
  form.name = d?.name ?? ''
  form.category = d?.category ?? defaultCategory.value
  form.referencePrice = d?.referencePrice ?? ''
  form.referencePriceCurrency = d?.referencePriceCurrency ?? baseCurrency.value
  form.description = d?.description ?? ''
  form.widthCm = d?.widthCm ?? ''
  form.depthCm = d?.depthCm ?? ''
  form.heightCm = d?.heightCm ?? ''
  form.material = d?.material ?? ''
  form.finish = d?.finish ?? ''
  form.technicalSheetUrl = d?.technicalSheetUrl ?? ''
  form.notes = d?.notes ?? ''
  form.isActive = d?.isActive ?? true
  form.imageUrlsRaw = d
    ? [...d.images]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => i.url)
        .join('\n')
    : ''
}
watch(() => props.initial, fill, { immediate: true })
watch(defaultCategory, (v) => {
  if (!form.category && v) form.category = v
})

const errors = computed(() => ({
  name: form.name.trim() ? '' : 'Ingrese el nombre',
  category: form.category.trim() ? '' : 'Seleccione la categoría',
  referencePrice:
    form.referencePrice === '' || Number(form.referencePrice) < 0 ? 'Ingrese un precio válido' : '',
}))
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

const numOrNull = (v: number | '') => (v === '' || Number.isNaN(Number(v)) ? null : Number(v))

const statusModel = computed({
  get: () => (form.isActive ? 'active' : 'inactive'),
  set: (v: string) => {
    form.isActive = v !== 'inactive'
  },
})
const pricePreview = computed(() =>
  form.referencePrice === '' ? '—' : format(Number(form.referencePrice), form.referencePriceCurrency as CurrencyCode),
)
const dimensionsPreview = computed(() =>
  formatDimensions(numOrNull(form.widthCm), numOrNull(form.depthCm), numOrNull(form.heightCm)),
)

function onSubmit() {
  touched.submitted = true
  if (hasErrors.value || !props.canWrite) return
  const code = form.code.trim().toUpperCase()
  emit('submit', {
    ...(!props.initial && code ? { code } : {}),
    name: form.name.trim(),
    category: form.category.trim(),
    referencePrice: Number(form.referencePrice),
    referencePriceCurrency: form.referencePriceCurrency,
    description: form.description.trim() || null,
    widthCm: numOrNull(form.widthCm),
    depthCm: numOrNull(form.depthCm),
    heightCm: numOrNull(form.heightCm),
    material: form.material.trim() || null,
    finish: form.finish.trim() || null,
    technicalSheetUrl: form.technicalSheetUrl.trim() || null,
    notes: form.notes.trim() || null,
    isActive: form.isActive,
    imageUrls: form.imageUrlsRaw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean),
  })
}
</script>

<template>
  <form
    :id="formId"
    :class="isPage ? 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3' : variant === 'modal' ? 'space-y-5' : 'space-y-6'"
    novalidate
    @submit.prevent="onSubmit"
  >
    <!-- ── Columna principal ── -->
    <div :class="isPage ? 'space-y-6 xl:col-span-2' : variant === 'modal' ? 'space-y-5' : 'space-y-6'">
      <FormSectionCard title="Identificación" subtitle="Código, nombre, categoría y estado en el catálogo">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormInput
            v-model="form.code"
            label="Código"
            :placeholder="initial ? '' : 'Automático'"
            :disabled="!!initial"
            :hint="initial ? 'No se puede cambiar' : 'Opcional'"
            :help="initial ? undefined : 'Si lo deja vacío, se genera solo con la categoría (MUE-<CAT>-nnnn). Una vez creado ya no se cambia.'"
          />
          <FormInput
            v-model="form.name"
            class="md:col-span-3"
            label="Nombre"
            required
            placeholder="Ej. Mesa de comedor Roble"
            :error="err('name')"
          />
          <FormSelect
            v-model="form.category"
            class="md:col-span-2"
            :options="categoryOptions"
            label="Categoría"
            required
            help="Grupo del catálogo (sillas, mesas…). También define el código automático."
            :error="err('category')"
          />
          <FormSelect
            v-model="statusModel"
            class="md:col-span-2"
            :options="statusOptions"
            label="Estado"
            help="Inactivo: el mueble y su historial se conservan, pero no se ofrece al crear nuevas OT de stock."
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Medidas y materiales" subtitle="Dimensiones en centímetros, material principal y acabado">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="form.widthCm"
            class="md:col-span-2"
            type="number"
            min="0"
            label="Ancho (cm)"
            help="Medida de lado a lado, en centímetros. Ej.: 180."
          />
          <FormInput
            v-model="form.depthCm"
            class="md:col-span-2"
            type="number"
            min="0"
            label="Fondo (cm)"
            help="Medida de adelante hacia atrás, en centímetros. Ej.: 90."
          />
          <FormInput
            v-model="form.heightCm"
            class="md:col-span-2"
            type="number"
            min="0"
            label="Alto (cm)"
            help="Medida desde el piso hasta la parte más alta, en centímetros. Ej.: 75."
          />
          <FormInput v-model="form.material" class="md:col-span-3" label="Material principal" placeholder="Ej. Roble" />
          <FormInput v-model="form.finish" class="md:col-span-3" label="Acabado" placeholder="Ej. Laca mate" />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Precio" subtitle="Precio referencial de venta del mueble">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput
            v-model="form.referencePrice"
            class="md:col-span-2"
            type="number"
            min="0"
            step="0.01"
            label="Precio de referencia"
            help="Precio de venta de lista de una unidad. Se compara con el costo para calcular el margen. Ej.: 1500."
            required
            :error="err('referencePrice')"
          />
          <FormSelect
            v-model="form.referencePriceCurrency"
            :options="currencyOptions"
            label="Moneda"
            :help="`Moneda del precio de referencia. El margen solo se calcula si es ${baseCurrency}, la moneda de los costos.`"
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Descripción y notas" subtitle="Detalle comercial, ficha técnica, imágenes y notas internas">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormTextarea v-model="form.description" class="md:col-span-2" label="Descripción" :rows="2" />
          <FormInput
            v-model="form.technicalSheetUrl"
            class="md:col-span-2"
            type="url"
            label="Ficha técnica (URL)"
            placeholder="https://…"
          />
          <FormTextarea v-model="form.notes" label="Notas internas" :rows="3" />
          <FormTextarea
            v-model="form.imageUrlsRaw"
            label="Imágenes (una URL por línea)"
            help="Pegue el enlace de cada foto en una línea distinta. El orden de las líneas es el orden de las fotos."
            :rows="3"
            placeholder="https://…"
          />
        </div>
      </FormSectionCard>
    </div>

    <!-- ── Lateral: resumen + acciones (fijo en escritorio) ── -->
    <aside v-if="isPage" class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard title="Resumen" subtitle="Así se verá en el catálogo">
        <dl class="space-y-3 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Código</dt>
            <dd class="font-mono font-medium text-gray-800 dark:text-white/90">{{ form.code.trim().toUpperCase() || 'Automático' }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Categoría</dt>
            <dd class="text-gray-800 dark:text-white/90">{{ form.category || '—' }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Medidas</dt>
            <dd class="text-gray-800 dark:text-white/90">{{ dimensionsPreview }}</dd>
          </div>
          <div class="flex justify-between gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
            <dt class="text-gray-500 dark:text-gray-400">Precio ref.</dt>
            <dd class="font-semibold text-gray-800 dark:text-white/90">{{ pricePreview }}</dd>
          </div>
        </dl>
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
