<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import type {
  ContabilidadCostCenterDTO,
  CreateContabilidadCostCenterBody,
  UpdateContabilidadCostCenterBody,
} from '../../domain/cost-center.types'
import { CENTROS_COSTO_HELP } from '../labels'

/** ContabilidadCentroCostoForm — alta / edición de un centro de costo. */
const props = withDefaults(
  defineProps<{
    center?: ContabilidadCostCenterDTO | null
    /** Todos los centros (para elegir el padre) */
    centers: ContabilidadCostCenterDTO[]
    formId: string
    variant?: 'page' | 'modal'
    canWrite?: boolean
    submitting?: boolean
  }>(),
  { center: null, variant: 'modal', canWrite: true, submitting: false },
)
const emit = defineEmits<{
  submit: [body: CreateContabilidadCostCenterBody | UpdateContabilidadCostCenterBody]
  cancel: []
}>()

const isModal = computed(() => props.variant === 'modal')
const form = reactive({ code: '', name: '', parentId: '', isActive: true })
const errors = reactive<{ code?: string; name?: string }>({})

watch(
  () => props.center,
  (c) => Object.assign(form, { code: c?.code ?? '', name: c?.name ?? '', parentId: c?.parentId ?? '', isActive: c?.isActive ?? true }),
  { immediate: true },
)

/** Excluye el propio centro y sus descendientes para evitar ciclos. */
const parentOptions = computed(() => {
  const blocked = new Set<string>()
  if (props.center) {
    blocked.add(props.center.id)
    let grew = true
    while (grew) {
      grew = false
      for (const c of props.centers) {
        if (c.parentId && blocked.has(c.parentId) && !blocked.has(c.id)) {
          blocked.add(c.id)
          grew = true
        }
      }
    }
  }
  return [
    { value: '', label: 'Sin centro padre' },
    ...props.centers
      .filter((c) => c.isActive && !blocked.has(c.id))
      .map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
  ]
})

function onSubmit() {
  errors.code = /^[A-Za-z0-9_-]{2,12}$/.test(form.code.trim())
    ? undefined
    : 'Use de 2 a 12 letras, números, guion o guion bajo.'
  errors.name = form.name.trim() ? undefined : 'El nombre es obligatorio.'
  if (errors.code || errors.name) return
  const body: UpdateContabilidadCostCenterBody = {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    parentId: form.parentId || null,
  }
  if (props.center) body.isActive = form.isActive
  emit('submit', body as CreateContabilidadCostCenterBody)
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
      <FormSectionCard title="Datos del centro" subtitle="Cómo se identifica en asientos y reportes">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="form.code"
            class="md:col-span-2"
            label="Código"
            :help="CENTROS_COSTO_HELP.code"
            placeholder="ADM"
            maxlength="12"
            :disabled="!canWrite"
            :error="errors.code"
            required
          />
          <FormInput
            v-model="form.name"
            class="md:col-span-4"
            label="Nombre"
            :help="CENTROS_COSTO_HELP.name"
            placeholder="Administración"
            :disabled="!canWrite"
            :error="errors.name"
            required
          />
          <FormSelect
            v-model="form.parentId"
            class="md:col-span-4"
            label="Centro padre"
            :help="CENTROS_COSTO_HELP.parent"
            :options="parentOptions"
            :disabled="!canWrite"
          />
          <FormCheckbox
            v-if="center"
            v-model="form.isActive"
            class="md:col-span-2 md:self-end md:pb-2"
            label="Centro activo"
            :help="CENTROS_COSTO_HELP.isActive"
            :disabled="!canWrite"
          />
        </div>
      </FormSectionCard>
    </div>
    <aside v-if="!isModal" class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 xl:sticky xl:top-24 dark:border-gray-800 dark:bg-white/3">
      <BaseButton v-if="canWrite" type="submit" variant="primary" icon="lucide:save" block :loading="submitting">Guardar</BaseButton>
      <BaseButton variant="outline" type="button" block @click="emit('cancel')">Cancelar</BaseButton>
    </aside>
  </form>
</template>
