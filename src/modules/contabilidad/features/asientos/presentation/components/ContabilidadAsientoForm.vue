<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import OptionCardGroup from '@shared/presentation/components/forms/OptionCardGroup.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useContabilidadAccountsTree } from '../../../plan-cuentas/presentation/composables/useContabilidadAccounts'
import { useContabilidadCostCentersList } from '../../../centros-costo/presentation/composables/useContabilidadCostCenters'
import {
  useContabilidadApplyJournalTemplate,
  useContabilidadJournalTemplates,
} from '../../../plantillas-asiento/presentation/composables/useContabilidadJournalTemplates'
import {
  FUNCTIONAL_CURRENCY,
  useContabilidadCurrencies,
} from '../../../../presentation/composables/useContabilidadCurrencies'
import type { ContabilidadPeriodDTO } from '../../../periodos/domain/period.types'
import type {
  ContabilidadJournalEntryDetailDTO,
  CreateContabilidadJournalBody,
  JournalLineFormRow,
} from '../../domain/journal.types'
import {
  defaultEntryDate,
  flattenMovementAccounts,
  formatPen,
  isDateInPeriod,
  journalBalanceState,
  journalDifference,
  linesFromDetail,
  linesToBody,
  newJournalLineRow,
  sumLineAmounts,
  hasAmount,
} from '../../domain/journal.utils'
import { ASIENTO_HELP } from '../labels'
import { periodName } from '../../../../presentation/utils/contabilidad-format'
import ContabilidadAsientoLineas from './ContabilidadAsientoLineas.vue'

/**
 * ContabilidadAsientoForm — cabecera (clase, fecha, glosa, plantilla) y líneas del asiento.
 * Página: dos columnas con resumen Debe/Haber fijo a la derecha (xl). Modal: una columna,
 * el resumen va al final y las acciones en el pie del modal.
 * Emite `submit` con el cuerpo y si se debe publicar después de guardar.
 */
const props = withDefaults(
  defineProps<{
    period: ContabilidadPeriodDTO | null
    entry?: ContabilidadJournalEntryDetailDTO | null
    variant?: 'page' | 'modal'
    formId?: string
    submitting?: boolean
    canWrite: boolean
  }>(),
  { entry: null, variant: 'page', formId: 'contabilidad-asiento-form', submitting: false },
)

const emit = defineEmits<{
  submit: [payload: { body: CreateContabilidadJournalBody; post: boolean }]
  cancel: []
}>()

const isModal = computed(() => props.variant === 'modal')
const isEdit = computed(() => Boolean(props.entry))

const { data: accountsData } = useContabilidadAccountsTree(ref(''))
const { data: costCenters } = useContabilidadCostCentersList(ref(''))
const { data: templatesData } = useContabilidadJournalTemplates()
const { mutate: applyTemplate, isPending: applyingTemplate } = useContabilidadApplyJournalTemplate()
const { data: currenciesData } = useContabilidadCurrencies()

const accountOptions = computed(() => flattenMovementAccounts(accountsData.value?.tree ?? []))
const costCenterOptions = computed(() => [
  { value: '', label: 'Sin centro de costo' },
  ...(costCenters.value ?? [])
    .filter((cc) => cc.isActive)
    .map((cc) => ({ value: cc.id, label: `${cc.code} — ${cc.name}` })),
])
const currencyOptions = computed(() => [
  { value: '', label: 'Soles (S/)' },
  ...(currenciesData.value ?? [])
    .filter((c) => c.code !== FUNCTIONAL_CURRENCY)
    .map((c) => ({ value: c.code, label: c.name ? `${c.name} (${c.code})` : c.code })),
])
const templateOptions = computed(() => [
  { value: '', label: 'Sin plantilla' },
  ...(templatesData.value?.templates ?? [])
    .filter((t) => t.isActive)
    .map((t) => ({ value: t.id, label: t.name })),
])

const entryKindOptions = [
  { value: 'NORMAL', label: 'Normal', description: 'Operaciones del día a día', icon: 'lucide:file-text' },
  { value: 'AJUSTE', label: 'Ajuste', description: 'Correcciones y provisiones de cierre', icon: 'lucide:sliders-horizontal' },
]

const form = ref({
  entryKind: 'NORMAL',
  entryDate: toCalendarDateString(),
  description: '',
})
const lines = ref<JournalLineFormRow[]>([newJournalLineRow(), newJournalLineRow()])
const selectedTemplateId = ref('')
const errors = ref<{ entryDate?: string; description?: string; lines?: string }>({})

watch(
  () => props.entry,
  (entry) => {
    if (!entry) return
    form.value = {
      entryKind: entry.entryKind === 'AJUSTE' ? 'AJUSTE' : 'NORMAL',
      entryDate: entry.entryDate.slice(0, 10),
      description: entry.description,
    }
    lines.value = linesFromDetail(entry.lines)
    while (lines.value.length < 2) lines.value.push(newJournalLineRow())
  },
  { immediate: true },
)

watch(
  () => props.period,
  (period) => {
    if (!period || isEdit.value) return
    form.value.entryDate = defaultEntryDate(period.year, period.month, toCalendarDateString())
  },
  { immediate: true },
)

const totals = computed(() => sumLineAmounts(lines.value))
const balanceState = computed(() => journalBalanceState(totals.value.totalDebit, totals.value.totalCredit))
const difference = computed(() => journalDifference(totals.value.totalDebit, totals.value.totalCredit))
const periodLabel = computed(() =>
  props.period ? props.period.label || periodName(props.period.year, props.period.month) : 'Sin periodo activo',
)
const periodClosed = computed(() => props.period?.status === 'CLOSED')
const filledLines = computed(() => lines.value.filter((l) => l.accountId && (hasAmount(l.debit) || hasAmount(l.credit))).length)

function validate(): boolean {
  const next: typeof errors.value = {}
  if (!form.value.entryDate) next.entryDate = 'Indique la fecha del asiento'
  else if (props.period && !isDateInPeriod(form.value.entryDate, props.period.year, props.period.month))
    next.entryDate = `La fecha debe estar en ${periodLabel.value}`
  if (!form.value.description.trim()) next.description = 'La glosa es obligatoria'
  const used = lines.value.filter((l) => l.accountId || hasAmount(l.debit) || hasAmount(l.credit))
  if (used.length < 2) next.lines = 'Registre al menos dos líneas con cuenta e importe'
  else if (used.some((l) => !l.accountId)) next.lines = 'Todas las líneas con importe deben tener cuenta'
  else if (used.some((l) => !hasAmount(l.debit) && !hasAmount(l.credit)))
    next.lines = 'Cada línea debe tener un importe en Debe o en Haber'
  errors.value = next
  return Object.keys(next).length === 0
}

function submit(post: boolean) {
  if (!props.period) {
    void markapAlert.toast.warning('Seleccione un periodo activo en la barra superior')
    return
  }
  if (!validate()) {
    void markapAlert.toast.warning('Revise los datos del asiento', Object.values(errors.value)[0])
    return
  }
  if (post && balanceState.value !== 'balanced') {
    void markapAlert.toast.warning('El asiento debe cuadrar (Debe = Haber) para publicarlo')
    return
  }
  const used = lines.value.filter((l) => l.accountId)
  emit('submit', {
    post,
    body: {
      periodId: props.period.id,
      entryDate: form.value.entryDate,
      description: form.value.description.trim(),
      entryKind: form.value.entryKind,
      lines: linesToBody(used),
    },
  })
}

function onTemplate(value: string | number | null) {
  selectedTemplateId.value = value ? String(value) : ''
  applySelectedTemplate()
}

function applySelectedTemplate() {
  if (!selectedTemplateId.value) return
  applyTemplate(selectedTemplateId.value, {
    onSuccess: (result) => {
      form.value.description = result.description?.trim() || result.templateName || form.value.description
      lines.value = result.lines.map((line) => ({
        ...newJournalLineRow(),
        accountId: line.accountId,
        debit: Number(line.debit) > 0 ? line.debit : '',
        credit: Number(line.credit) > 0 ? line.credit : '',
        costCenterId: line.costCenterId ?? '',
        description: line.description ?? '',
      }))
      while (lines.value.length < 2) lines.value.push(newJournalLineRow())
      void markapAlert.toast.success(`Plantilla «${result.templateName}» aplicada`)
    },
  })
}

defineExpose({ submit })
</script>

<template>
  <form
    :id="formId"
    :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'"
    novalidate
    @submit.prevent="submit(true)"
  >
    <div :class="isModal ? 'space-y-5' : 'min-w-0 space-y-6 xl:col-span-2'">
      <FormSectionCard title="Datos del asiento" subtitle="Clase, fecha y descripción de la operación">
        <div class="space-y-4">
          <OptionCardGroup
            v-model="form.entryKind"
            label="Clase de asiento"
            :help="ASIENTO_HELP.entryKind"
            :options="entryKindOptions"
            :columns="2"
            :disabled="!canWrite"
          />
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormInput
              v-model="form.entryDate"
              type="date"
              label="Fecha"
              :help="ASIENTO_HELP.entryDate"
              :error="errors.entryDate"
              required
            />
            <FormSelect
              v-if="!isEdit"
              :model-value="selectedTemplateId"
              class="sm:col-span-2"
              label="Plantilla"
              :help="ASIENTO_HELP.template"
              :options="templateOptions"
              :hint="selectedTemplateId ? 'Reemplaza las líneas actuales' : undefined"
              @update:model-value="onTemplate"
            />
          </div>
          <FormTextarea
            v-model="form.description"
            label="Glosa"
            :help="ASIENTO_HELP.glosa"
            placeholder="Ej. Pago de alquiler de oficina de octubre"
            :rows="2"
            :error="errors.description"
            required
          />
          <p v-if="applyingTemplate" class="text-theme-xs text-gray-400">Aplicando plantilla…</p>
        </div>
      </FormSectionCard>

      <FormSectionCard
        title="Líneas"
        subtitle="Cuentas con su importe en Debe o en Haber"
        :help="ASIENTO_HELP.debitCredit"
      >
        <ContabilidadAsientoLineas
          v-model="lines"
          :account-options="accountOptions"
          :cost-center-options="costCenterOptions"
          :currency-options="currencyOptions"
          :can-write="canWrite"
        />
        <p v-if="errors.lines" class="mt-3 text-theme-xs text-error-500">{{ errors.lines }}</p>
      </FormSectionCard>
    </div>

    <aside :class="isModal ? '' : 'space-y-6 xl:sticky xl:top-24'">
      <div class="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
            Resumen
            <HelpTooltip :text="ASIENTO_HELP.debitCredit" :size="14" />
          </h3>
          <Badge v-if="balanceState === 'balanced'" variant="success">
            <AppIcon icon="lucide:check-circle-2" :size="13" /> Cuadrado
          </Badge>
          <Badge v-else-if="balanceState === 'unbalanced'" variant="warning">
            <AppIcon icon="lucide:alert-triangle" :size="13" /> Descuadrado
          </Badge>
          <Badge v-else variant="neutral">Sin importes</Badge>
        </div>
        <dl class="space-y-2 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Periodo</dt>
            <dd class="text-right font-medium text-gray-800 dark:text-white/90">
              {{ periodLabel }}
              <span v-if="periodClosed" class="block text-theme-xs text-error-500">Cerrado</span>
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Líneas completas</dt>
            <dd class="font-medium tabular-nums text-gray-800 dark:text-white/90">{{ filledLines }}</dd>
          </div>
          <div class="flex justify-between gap-3 border-t border-gray-100 pt-2 dark:border-gray-800">
            <dt class="text-gray-500 dark:text-gray-400">Total Debe</dt>
            <dd class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ formatPen(totals.totalDebit) }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Total Haber</dt>
            <dd class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ formatPen(totals.totalCredit) }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-gray-500 dark:text-gray-400">Diferencia</dt>
            <dd
              class="font-semibold tabular-nums"
              :class="difference > 0 ? 'text-warning-600 dark:text-warning-400' : 'text-gray-800 dark:text-white/90'"
            >
              {{ formatPen(difference) }}
            </dd>
          </div>
        </dl>

        <div v-if="!isModal" class="space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <BaseButton
            v-if="canWrite"
            type="submit"
            variant="primary"
            icon="lucide:check"
            block
            :loading="submitting"
            loading-text="Guardando..."
            :disabled="periodClosed"
          >
            Publicar
          </BaseButton>
          <BaseButton
            v-if="canWrite"
            type="button"
            variant="outline"
            icon="lucide:save"
            block
            :disabled="submitting || periodClosed"
            @click="submit(false)"
          >
            Guardar borrador
          </BaseButton>
          <BaseButton variant="ghost" type="button" block @click="emit('cancel')">Cancelar</BaseButton>
          <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
            Al publicar se asigna el número del libro diario y ya no se puede editar.
          </p>
        </div>
      </div>
    </aside>
  </form>
</template>
