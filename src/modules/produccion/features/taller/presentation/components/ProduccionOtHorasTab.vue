<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionLaborRatesList } from '../../../costos/presentation/composables/useProduccionCosts'
import { useWorkOrderMutations } from '../composables/useProduccionWorkOrders'
import { canRegisterWork, parseQty, WORK_DISABLED_HINT } from '../../domain/work-order-rules'
import type { ProduccionWorkOrderDetail, ProduccionWorkOrderLaborLog } from '../../domain/work-orders.types'
import { formatDate, formatQty, toDateInput } from '../labels'
/** Pestaña Horas: registro de mano de obra por etapa, trabajador y tarifa (moneda base); solo con la OT en proceso. */

const props = defineProps<{ workOrder: ProduccionWorkOrderDetail; canWrite: boolean }>()
const { format, baseCurrency } = useProduccionMoney()
const m = useWorkOrderMutations()

const wo = computed(() => props.workOrder)
const canLog = computed(() => canRegisterWork(wo.value.status))
const editable = computed(() => props.canWrite && canLog.value)
const logs = computed(() => [...wo.value.laborLogs].sort((a, b) => b.workedAt.localeCompare(a.workedAt)))
const totalHours = computed(() => Math.round(logs.value.reduce((s, l) => s + l.hours, 0) * 100) / 100)
const totalCost = computed(() => Math.round(logs.value.reduce((s, l) => s + l.total, 0) * 100) / 100)

const { data: rates } = useProduccionLaborRatesList(ref({ page: 1, limit: 100, isActive: true }))
const rateOptions = computed(() => [
  { value: '', label: 'Sin tarifa (manual)' },
  ...(rates.value?.data ?? []).map((r) => ({ value: r.id, label: `${r.name} · ${r.stage} · ${format(r.hourlyRate)}/h` })),
])
const stageOptions = computed(() => [
  { value: '', label: 'Sin etapa' },
  ...[...wo.value.stages].sort((a, b) => a.sortOrder - b.sortOrder).map((s) => ({ value: s.id, label: s.label })),
])

const open = ref(false)
const editing = ref<ProduccionWorkOrderLaborLog | null>(null)
const form = reactive({ stageId: '', laborRateId: '', workerName: '', workedAt: '', hours: '', hourlyRate: '', notes: '' })
const submitted = ref(false)

function openLog(l: ProduccionWorkOrderLaborLog | null) {
  editing.value = l
  const current = wo.value.stages.find((s) => s.stageKey === wo.value.currentStageKey)
  form.stageId = l ? (l.stageId ?? '') : (current?.id ?? '')
  form.laborRateId = l?.laborRateId ?? ''
  form.workerName = l?.workerName ?? ''
  form.workedAt = l ? toDateInput(l.workedAt) : toCalendarDateString()
  form.hours = l ? String(l.hours) : ''
  form.hourlyRate = l ? String(l.hourlyRate) : ''
  form.notes = l?.notes ?? ''
  submitted.value = false
  open.value = true
}
function onRate(v: string | number | null) {
  form.laborRateId = v == null ? '' : String(v)
  const r = rates.value?.data.find((x) => x.id === form.laborRateId)
  if (!r) return
  form.hourlyRate = String(r.hourlyRate)
  // Si la tarifa es de una etapa de la OT y aún no hay etapa elegida, la propone
  if (!form.stageId) {
    const st = wo.value.stages.find((s) => s.stageKey === r.stage || s.label.toLowerCase() === r.stage.toLowerCase())
    if (st) form.stageId = st.id
  }
}

const hours = computed(() => parseQty(form.hours))
const rate = computed(() => parseQty(form.hourlyRate))
const lineTotal = computed(() =>
  hours.value != null && rate.value != null ? Math.round(hours.value * rate.value * 100) / 100 : null,
)
const errors = computed(() => ({
  workerName: form.workerName.trim() ? '' : 'Ingrese el trabajador',
  workedAt: form.workedAt ? '' : 'Ingrese la fecha',
  hours: hours.value != null && Math.round(hours.value * 100) / 100 > 0 ? '' : 'Ingrese horas mayores a 0',
  hourlyRate:
    form.hourlyRate.trim() === ''
      ? form.laborRateId
        ? ''
        : 'Ingrese la tarifa o elija una del catálogo'
      : rate.value != null && rate.value >= 0
        ? ''
        : 'Tarifa inválida',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  try {
    await m.saveLaborLog.mutateAsync({
      id: wo.value.id,
      logId: editing.value?.id ?? null,
      payload: {
        stageId: form.stageId || null,
        laborRateId: form.laborRateId || null,
        workerName: form.workerName.trim(),
        workedAt: form.workedAt,
        hours: Math.round(hours.value! * 100) / 100,
        hourlyRate: form.hourlyRate.trim() === '' ? null : rate.value,
        notes: form.notes.trim() || null,
      },
    })
    open.value = false
  } catch {
    void 0
  }
}

async function remove(l: ProduccionWorkOrderLaborLog) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Quitar registro de horas?',
    text: `${l.workerName} · ${formatQty(l.hours)} h`,
    confirmText: 'Quitar',
  })
  if (!ok) return
  try {
    await m.deleteLaborLog.mutateAsync({ id: wo.value.id, logId: l.id })
  } catch {
    void 0
  }
}

const th = 'whitespace-nowrap px-4 py-2.5 text-left text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400'
const td = 'px-4 py-2.5 text-sm'
</script>

<template>
  <BaseCard padding="none" class="block overflow-hidden">
    <div class="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center dark:border-gray-800">
      <div class="min-w-0 flex-1">
        <h3 class="flex items-center gap-1.5 text-sm font-semibold text-gray-800 dark:text-white/90">
          Horas de mano de obra
          <HelpTooltip
            :size="14"
            width="w-72"
            text="Horas trabajadas en esta OT. Cada registro (horas × tarifa) suma al costo real de mano de obra. Solo se registran con la OT en proceso."
          />
        </h3>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ formatQty(totalHours) }} h · {{ format(totalCost) }} ({{ baseCurrency }})
        </p>
        <p v-if="canWrite && !canLog" class="mt-0.5 text-xs text-warning-600 dark:text-warning-500">{{ WORK_DISABLED_HINT }}.</p>
      </div>
      <span v-if="canWrite" class="flex" :title="canLog ? undefined : WORK_DISABLED_HINT">
        <BaseButton variant="primary" size="sm" icon="lucide:plus" class="w-full sm:w-auto" :disabled="!canLog" @click="openLog(null)">Registrar horas</BaseButton>
      </span>
    </div>
    <div class="overflow-x-auto">
      <table class="min-w-full">
        <thead class="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900">
          <tr>
            <th :class="th">Fecha</th>
            <th :class="th">Etapa</th>
            <th :class="th">Trabajador</th>
            <th :class="[th, 'text-right']">Horas</th>
            <th :class="[th, 'text-right']">Tarifa/h</th>
            <th :class="[th, 'text-right']">Total</th>
            <th v-if="editable" :class="[th, 'w-12']" />
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
          <tr v-for="l in logs" :key="l.id">
            <td :class="[td, 'whitespace-nowrap text-gray-600 dark:text-gray-400']">{{ formatDate(l.workedAt) }}</td>
            <td :class="td">{{ l.stageLabel ?? '—' }}</td>
            <td :class="td">
              <span class="text-gray-800 dark:text-white/90">{{ l.workerName }}</span>
              <span v-if="l.notes" class="block text-xs text-gray-500">{{ l.notes }}</span>
            </td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ formatQty(l.hours) }}</td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(l.hourlyRate) }}</td>
            <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(l.total) }}</td>
            <td v-if="editable" :class="[td, 'text-right']">
              <ActionsDropdown
                :items="[
                  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openLog(l) },
                  { label: 'Quitar', icon: 'lucide:trash-2', onClick: () => void remove(l) },
                ]"
              />
            </td>
          </tr>
          <tr v-if="!logs.length">
            <td :colspan="editable ? 7 : 6" class="px-4 py-12 text-center text-sm text-gray-400">Sin horas registradas.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="open" :title="editing ? 'Editar horas' : 'Registrar horas'" size="lg" persistent>
      <form id="produccion-ot-horas-form" class="space-y-4" novalidate @submit.prevent="save">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormSelect
            :model-value="form.stageId"
            class="md:col-span-2"
            label="Etapa"
            help="Etapa de la OT en la que se trabajó (corte, ensamble…). Se propone la etapa actual."
            :options="stageOptions"
            @update:model-value="form.stageId = ($event as string | null) ?? ''"
          />
          <FormSelect
            :model-value="form.laborRateId"
            class="md:col-span-4"
            label="Tarifa de mano de obra"
            help="Elija una tarifa guardada para llenar el precio por hora. Con «Sin tarifa (manual)» lo escribe usted."
            :options="rateOptions"
            @update:model-value="onRate"
          />
          <FormInput v-model="form.workerName" class="md:col-span-3" label="Trabajador" required placeholder="Nombre" :error="err('workerName')" />
          <FormInput v-model="form.workedAt" class="md:col-span-3" type="date" label="Fecha" required :error="err('workedAt')" />
          <FormInput
            v-model="form.hours"
            class="md:col-span-3"
            type="text"
            inputmode="decimal"
            label="Horas"
            help="Horas trabajadas ese día. Use decimales para fracciones: 1.5 = una hora y media."
            required
            :error="err('hours')"
          />
          <FormInput
            v-model="form.hourlyRate"
            class="md:col-span-3"
            type="text"
            inputmode="decimal"
            :label="`Tarifa por hora (${baseCurrency})`"
            :help="`Lo que cuesta una hora de este trabajo, en ${baseCurrency}. Horas × tarifa = costo de este registro.`"
            :required="!form.laborRateId"
            :hint="lineTotal != null ? `Total: ${format(lineTotal)}` : undefined"
            :error="err('hourlyRate')"
          />
        </div>
        <FormTextarea v-model="form.notes" label="Notas" :rows="2" />
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-ot-horas-form" variant="primary" icon="lucide:save" :loading="m.saveLaborLog.isPending.value">
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </BaseCard>
</template>
