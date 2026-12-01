<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { useService } from '@shared/presentation/di/services'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import { produccionCatalogRepositoryKey } from '../../../catalogo/application/ports/catalog.port'
import { produccionCatalogKeys } from '../../../catalogo/presentation/composables/useProduccionCatalog'
import { parseQty } from '../../domain/work-order-rules'
import type {
  CreateStockWorkOrderPayload,
  ProduccionWorkOrderDetail,
  ProduccionWorkOrderPriority,
  UpdateWorkOrderHeaderPayload,
} from '../../domain/work-orders.types'
import { toDateInput, WO_PRIORITY_CARDS } from '../labels'
/**
 * ProduccionOtForm — mismo diseño que ClienteForm de Alquileres.
 * `modal` (alta de OT de stock): Mueble · Programación · Notas apiladas.
 * `page` (pestaña Resumen de la ficha): Programación y Notas + lateral con resumen y acciones;
 * sin la sección Mueble (las líneas de una OT no se editan).
 */

const props = withDefaults(
  defineProps<{
    formId: string
    variant?: 'page' | 'modal'
    initial?: ProduccionWorkOrderDetail | null
    submitLabel?: string
    submitting?: boolean
    canWrite?: boolean
    readonly?: boolean
  }>(),
  { variant: 'modal', initial: null, submitLabel: 'Guardar', submitting: false, canWrite: true, readonly: false },
)
const emit = defineEmits<{
  create: [payload: CreateStockWorkOrderPayload]
  update: [payload: UpdateWorkOrderHeaderPayload]
  cancel: []
}>()

const isModal = computed(() => props.variant === 'modal')
const isCreate = computed(() => !props.initial)
const disabled = computed(() => props.readonly || !props.canWrite)

const form = reactive({
  furnitureId: '',
  quantity: '1',
  scheduledStart: '',
  scheduledEnd: '',
  dueAt: '',
  priority: 'NORMAL' as ProduccionWorkOrderPriority,
  assignedTo: '',
  notes: '',
})
const touched = reactive({ submitted: false })

function fill() {
  const d = props.initial
  form.furnitureId = ''
  form.quantity = '1'
  form.scheduledStart = toDateInput(d?.scheduledStart)
  form.scheduledEnd = toDateInput(d?.scheduledEnd)
  form.dueAt = toDateInput(d?.dueAt)
  form.priority = d?.priority ?? 'NORMAL'
  form.assignedTo = d?.assignedTo ?? ''
  form.notes = d?.notes ?? ''
}
watch(() => props.initial, fill, { immediate: true })

defineExpose({ reset: fill })

// Muebles de catálogo (sin fichas a medida), solo en el alta
const catalogRepo = useService(produccionCatalogRepositoryKey)
const { data: furniture, isPending: loadingFurniture } = useQuery({
  queryKey: [...produccionCatalogKeys.all, 'stock-work-order-options'],
  queryFn: () =>
    fetchAllPages(
      (page, limit) =>
        catalogRepo.getList({ applicationSlug: PRODUCCION_APP_SLUG, page, limit, isActive: true, includeCustom: false }),
      100,
    ),
  enabled: isCreate,
  staleTime: 60_000,
})
const furnitureOptions = computed(() =>
  (furniture.value ?? [])
    .filter((f) => !f.isCustom)
    .map((f) => ({ value: f.id, label: `${f.code} · ${f.name}`, description: f.category })),
)
const selectedFurniture = computed(() => (furniture.value ?? []).find((f) => f.id === form.furnitureId) ?? null)

const qty = computed(() => parseQty(form.quantity))
const errors = computed(() => ({
  furnitureId: isCreate.value && !form.furnitureId ? 'Elija un mueble del catálogo' : '',
  quantity: isCreate.value && !(qty.value != null && qty.value > 0) ? 'Ingrese una cantidad mayor a 0' : '',
  scheduledEnd:
    form.scheduledStart && form.scheduledEnd && form.scheduledEnd < form.scheduledStart
      ? 'El fin no puede ser antes del inicio'
      : '',
}))
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

function onCancel() {
  fill()
  touched.submitted = false
  emit('cancel')
}

function onSubmit() {
  touched.submitted = true
  if (hasErrors.value || disabled.value) return
  const header = {
    scheduledStart: form.scheduledStart || null,
    scheduledEnd: form.scheduledEnd || null,
    dueAt: form.dueAt || null,
    priority: form.priority,
    assignedTo: form.assignedTo.trim() || null,
    notes: form.notes.trim() || null,
  }
  if (isCreate.value) emit('create', { furnitureId: form.furnitureId, quantity: qty.value!, ...header })
  else emit('update', header)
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
      <FormSectionCard
        v-if="isCreate"
        title="Mueble"
        subtitle="Mueble del catálogo y cantidad a fabricar para stock"
        help="Una OT de stock fabrica muebles para tener en almacén, sin cliente. Las OT de pedido se crean solas desde el pedido de venta."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormCombobox
            v-model="form.furnitureId"
            class="md:col-span-3"
            label="Mueble"
            required
            help="Solo aparecen muebles activos del catálogo; los muebles a medida no se fabrican para stock."
            :options="furnitureOptions"
            :loading="loadingFurniture"
            placeholder="Buscar por código o nombre…"
            empty-text="Sin muebles de catálogo"
            :error="err('furnitureId')"
          />
          <FormInput
            v-model="form.quantity"
            type="text"
            inputmode="decimal"
            label="Cantidad"
            required
            help="Unidades a fabricar. Los materiales del BOM se multiplican por esta cantidad. Ej.: 4."
            :error="err('quantity')"
          />
        </div>
        <p class="mt-3 text-xs text-gray-500 dark:text-gray-400">
          La lista de materiales se copia del BOM (lista de materiales) del mueble × cantidad y el costo estimado, del costeo vigente.
          <template v-if="selectedFurniture"> Categoría: {{ selectedFurniture.category }}.</template>
        </p>
      </FormSectionCard>

      <FormSectionCard
        title="Programación"
        subtitle="Fechas, prioridad y responsable"
        help="Se puede cambiar mientras la OT esté pendiente o en proceso. Al cerrarla o cancelarla ya no se edita."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput
            v-model="form.scheduledStart"
            type="date"
            label="Inicio programado"
            help="Día en que el taller planea empezar. Es una referencia para organizar el trabajo."
            :disabled="disabled"
          />
          <FormInput
            v-model="form.scheduledEnd"
            type="date"
            label="Fin programado"
            help="Día en que se espera terminar. No puede ser antes del inicio programado."
            :disabled="disabled"
            :error="err('scheduledEnd')"
          />
          <FormInput
            v-model="form.dueAt"
            type="date"
            label="Fecha compromiso"
            help="Fecha prometida para entregar el mueble (al cliente o al almacén). Sirve para priorizar."
            :disabled="disabled"
          />
          <OptionCardGroup
            class="md:col-span-3"
            :model-value="form.priority"
            label="Prioridad"
            help="Indica qué OT atender primero. En el tablero, «Urgente» se ve en rojo y «Alta» en naranja; también puede filtrar por prioridad."
            :columns="4"
            :options="WO_PRIORITY_CARDS"
            :disabled="disabled"
            @update:model-value="form.priority = ($event as ProduccionWorkOrderPriority) || form.priority"
          />
          <FormInput v-model="form.assignedTo" class="md:col-span-2" label="Responsable" placeholder="Maestro o jefe de taller" :disabled="disabled" />
        </div>
      </FormSectionCard>

      <FormSectionCard v-if="isModal || !$slots.summary" title="Notas" subtitle="Indicaciones para el taller">
        <FormTextarea v-model="form.notes" :rows="3" placeholder="Acabado, medidas especiales, prioridades…" :disabled="disabled" />
      </FormSectionCard>
    </div>

    <aside v-if="!isModal" class="space-y-6 xl:sticky xl:top-24">
      <slot name="summary" />
      <FormSectionCard v-if="$slots.summary" title="Notas" subtitle="Indicaciones para el taller">
        <FormTextarea v-model="form.notes" :rows="4" placeholder="Acabado, medidas especiales, prioridades…" :disabled="disabled" />
      </FormSectionCard>
      <div class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <BaseButton
          v-if="canWrite && !readonly"
          type="submit"
          variant="primary"
          icon="lucide:save"
          block
          :loading="submitting"
          loading-text="Guardando..."
        >
          {{ submitLabel }}
        </BaseButton>
        <BaseButton variant="outline" type="button" block :disabled="readonly" @click="onCancel">Cancelar</BaseButton>
        <p v-if="readonly" class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          La OT está cerrada: la cabecera ya no se edita.
        </p>
        <p v-else class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los campos con <span class="text-error-500">*</span> son obligatorios
        </p>
      </div>
    </aside>
  </form>
</template>
