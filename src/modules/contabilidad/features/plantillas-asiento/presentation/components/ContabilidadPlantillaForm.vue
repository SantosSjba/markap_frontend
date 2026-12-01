<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatAmount } from '../../../../presentation/utils/contabilidad-format'
import {
  linesFromTemplate,
  linesToBody,
  newJournalTemplateLineRow,
  templateTotals,
  type ContabilidadJournalTemplateDTO,
  type CreateJournalTemplateBody,
  type JournalTemplateLineFormRow,
} from '../../domain/journal-template.types'
import { PLANTILLAS_HELP } from '../labels'

/**
 * ContabilidadPlantillaForm — datos de la plantilla y sus líneas.
 * Cada línea es una tarjeta en móvil y una fila compacta desde `lg`.
 */
const props = withDefaults(
  defineProps<{
    template?: ContabilidadJournalTemplateDTO | null
    accountOptions: { value: string; label: string }[]
    costCenterOptions: { value: string; label: string }[]
    formId: string
    variant?: 'page' | 'modal'
    canWrite?: boolean
    submitting?: boolean
  }>(),
  { template: null, variant: 'modal', canWrite: true, submitting: false },
)
const emit = defineEmits<{ submit: [body: CreateJournalTemplateBody]; cancel: [] }>()

const isModal = computed(() => props.variant === 'modal')
const form = reactive({ name: '', description: '', isActive: true })
const lines = ref<JournalTemplateLineFormRow[]>([])
const nameError = ref<string>()

watch(
  () => props.template,
  (t) => {
    Object.assign(form, { name: t?.name ?? '', description: t?.description ?? '', isActive: t?.isActive ?? true })
    lines.value = t ? linesFromTemplate(t) : [newJournalTemplateLineRow(), newJournalTemplateLineRow()]
  },
  { immediate: true },
)

const totals = computed(() => templateTotals(lines.value))
const hasAmounts = computed(() => totals.value.debit > 0 || totals.value.credit > 0)
const balanced = computed(() => Math.abs(totals.value.debit - totals.value.credit) < 0.005)

function addLine() {
  lines.value.push(newJournalTemplateLineRow())
}
function removeLine(index: number) {
  if (lines.value.length <= 2) {
    void markapAlert.toast.warning('La plantilla requiere al menos dos líneas')
    return
  }
  lines.value.splice(index, 1)
}
function onDebit(line: JournalTemplateLineFormRow) {
  if (String(line.defaultDebit).trim()) line.defaultCredit = ''
}
function onCredit(line: JournalTemplateLineFormRow) {
  if (String(line.defaultCredit).trim()) line.defaultDebit = ''
}

function onSubmit() {
  nameError.value = form.name.trim() ? undefined : 'El nombre es obligatorio.'
  if (nameError.value) return
  const body = linesToBody(lines.value)
  if (body.length < 2) {
    void markapAlert.toast.warning('Agregue al menos dos líneas con cuenta')
    return
  }
  emit('submit', {
    name: form.name.trim(),
    description: form.description.trim() || null,
    isActive: form.isActive,
    lines: body,
  })
}
</script>

<template>
  <form :id="formId" :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'" novalidate @submit.prevent="onSubmit">
    <div :class="isModal ? 'space-y-5' : 'space-y-6 xl:col-span-2'">
      <FormSectionCard title="Datos de la plantilla" subtitle="Cómo aparecerá al registrar un asiento">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.name" class="md:col-span-2" label="Nombre" :help="PLANTILLAS_HELP.name" placeholder="Planilla mensual" :error="nameError" :disabled="!canWrite" required />
          <FormCheckbox v-model="form.isActive" class="md:self-end md:pb-2" label="Plantilla activa" :help="PLANTILLAS_HELP.isActive" :disabled="!canWrite" />
          <FormTextarea v-model="form.description" class="md:col-span-3" label="Glosa propuesta" :help="PLANTILLAS_HELP.description" :rows="2" :disabled="!canWrite" />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Líneas" subtitle="Cuentas e importes sugeridos" :help="PLANTILLAS_HELP.lines">
        <div class="space-y-3">
          <div
            v-for="(line, index) in lines"
            :key="line.key"
            class="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 p-3 lg:grid-cols-12 lg:items-end lg:gap-2 lg:rounded-none lg:border-0 lg:border-b lg:p-0 lg:pb-3 dark:border-gray-800"
          >
            <div class="col-span-2 flex items-center justify-between lg:hidden">
              <span class="text-theme-xs font-medium text-gray-500 dark:text-gray-400">Línea {{ index + 1 }}</span>
              <IconButton v-if="canWrite" icon="lucide:trash-2" label="Quitar línea" danger @click="removeLine(index)" />
            </div>
            <FormCombobox v-model="line.accountId" class="col-span-2 lg:col-span-4" label="Cuenta" :help="index === 0 ? PLANTILLAS_HELP.account : undefined" :options="accountOptions" placeholder="Buscar cuenta…" :disabled="!canWrite" />
            <FormInput v-model="line.defaultDebit" class="lg:col-span-2" label="Debe" :help="index === 0 ? PLANTILLAS_HELP.debit : undefined" inputmode="decimal" placeholder="0.00" size="sm" input-class="text-right" :disabled="!canWrite" @input="onDebit(line)" />
            <FormInput v-model="line.defaultCredit" class="lg:col-span-2" label="Haber" :help="index === 0 ? PLANTILLAS_HELP.credit : undefined" inputmode="decimal" placeholder="0.00" size="sm" input-class="text-right" :disabled="!canWrite" @input="onCredit(line)" />
            <FormSelect v-model="line.costCenterId" class="col-span-2 lg:col-span-2" label="Centro de costo" :help="index === 0 ? PLANTILLAS_HELP.costCenter : undefined" :options="costCenterOptions" size="sm" :disabled="!canWrite" />
            <FormInput v-model="line.description" class="col-span-2 lg:col-span-1" label="Detalle" :help="index === 0 ? PLANTILLAS_HELP.lineDescription : undefined" size="sm" :disabled="!canWrite" />
            <div class="hidden lg:col-span-1 lg:flex lg:justify-end lg:pb-0.5">
              <IconButton v-if="canWrite" icon="lucide:trash-2" label="Quitar línea" danger @click="removeLine(index)" />
            </div>
          </div>
          <BaseButton v-if="canWrite" type="button" variant="outline" size="sm" icon="lucide:plus" @click="addLine">Agregar línea</BaseButton>
        </div>
      </FormSectionCard>

      <div class="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 px-4 py-3 text-sm dark:border-gray-800">
        <span class="text-gray-500 dark:text-gray-400">Debe <strong class="tabular-nums text-gray-800 dark:text-white/90">S/ {{ formatAmount(totals.debit) }}</strong></span>
        <span class="text-gray-500 dark:text-gray-400">Haber <strong class="tabular-nums text-gray-800 dark:text-white/90">S/ {{ formatAmount(totals.credit) }}</strong></span>
        <Badge v-if="!hasAmounts" variant="neutral">Sin importes sugeridos</Badge>
        <Badge v-else :variant="balanced ? 'success' : 'warning'">{{ balanced ? 'Cuadrada' : 'Debe y Haber no coinciden' }}</Badge>
        <HelpTooltip title="Totales" :text="PLANTILLAS_HELP.totals" />
      </div>
    </div>
    <aside v-if="!isModal" class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 xl:sticky xl:top-24 dark:border-gray-800 dark:bg-white/3">
      <BaseButton v-if="canWrite" type="submit" variant="primary" icon="lucide:save" block :loading="submitting">Guardar</BaseButton>
      <BaseButton variant="outline" type="button" block @click="emit('cancel')">Cancelar</BaseButton>
    </aside>
  </form>
</template>
