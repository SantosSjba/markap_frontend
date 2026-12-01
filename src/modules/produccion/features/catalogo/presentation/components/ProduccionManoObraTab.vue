<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import {
  useProduccionFurnitureCosting,
  useProduccionLaborRatesList,
  useUpdateProduccionFurnitureCosting,
} from '../../../costos/presentation/composables/useProduccionCosts'
import type { CostingLaborLine } from '../../../costos/domain/costs.types'
/** ProduccionManoObraTab — horas de mano de obra del mueble (tarifas del catálogo o manuales), en moneda base. */

const props = defineProps<{ furnitureId: string; canWrite?: boolean }>()
const fid = computed(() => props.furnitureId)
const { format, baseCurrency } = useProduccionMoney()
const { data: costing, isLoading } = useProduccionFurnitureCosting(fid)
const { data: rates } = useProduccionLaborRatesList(ref({ page: 1, limit: 100, isActive: true }))
const updateMut = useUpdateProduccionFurnitureCosting(fid)

const entries = computed(() => costing.value?.laborEntries ?? [])
const total = computed(() => entries.value.reduce((s, l) => s + l.lineTotal, 0))
const rateOptions = computed(() => [
  { value: '', label: 'Manual' },
  ...(rates.value?.data ?? []).map((r) => ({ value: r.id, label: `${r.name} · ${r.stage}` })),
])

const open = ref(false)
const editingId = ref<string | null>(null)
const form = ref({ laborRateId: '', description: '', hours: 1 as number | '', hourlyRate: '' as number | '' })
const submitted = ref(false)

const errors = computed(() => ({
  description: form.value.description.trim() ? '' : 'Ingrese la descripción',
  hours: Number(form.value.hours) > 0 ? '' : 'Ingrese horas mayores a 0',
  hourlyRate: form.value.hourlyRate !== '' && Number(form.value.hourlyRate) >= 0 ? '' : 'Ingrese la tarifa',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

function openNew() {
  editingId.value = null
  form.value = { laborRateId: '', description: '', hours: 1, hourlyRate: '' }
  submitted.value = false
  open.value = true
}
function openEdit(l: CostingLaborLine) {
  editingId.value = l.id
  form.value = { laborRateId: l.laborRateId ?? '', description: l.description, hours: l.hours, hourlyRate: l.hourlyRate }
  submitted.value = false
  open.value = true
}
function onRateChange(id: string | number | null) {
  const rateId = id == null ? '' : String(id)
  form.value.laborRateId = rateId
  const r = rates.value?.data.find((x) => x.id === rateId)
  if (r) {
    form.value.description = r.name
    form.value.hourlyRate = r.hourlyRate
  }
}

const toInput = (l: Pick<CostingLaborLine, 'laborRateId' | 'description' | 'hours' | 'hourlyRate'>) => ({
  laborRateId: l.laborRateId || null,
  description: l.description,
  hours: l.hours,
  hourlyRate: l.hourlyRate,
})

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const edited = {
    laborRateId: form.value.laborRateId || null,
    description: form.value.description.trim(),
    hours: Number(form.value.hours),
    hourlyRate: Number(form.value.hourlyRate),
  }
  const next = entries.value.map((l) => (l.id === editingId.value ? edited : toInput(l)))
  if (!editingId.value) next.push(edited)
  try {
    await updateMut.mutateAsync({ laborEntries: next })
    open.value = false
  } catch {
    void 0
  }
}

async function remove(l: CostingLaborLine) {
  const ok = await markapAlert.confirmDanger({ title: '¿Quitar mano de obra?', text: l.description, confirmText: 'Quitar' })
  if (!ok) return
  try {
    await updateMut.mutateAsync({ laborEntries: entries.value.filter((x) => x.id !== l.id).map(toInput) })
  } catch {
    void 0
  }
}

const th = 'whitespace-nowrap border-b border-gray-200 px-4 py-2.5 text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:text-gray-400'
const td = 'border-b border-gray-100 px-4 py-2.5 text-sm dark:border-gray-800'
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="flex flex-wrap items-center gap-x-1 text-sm text-gray-500 dark:text-gray-400">
        <HelpTooltip
          :size="14"
          width="w-72"
          align="start"
          text="Horas que toma fabricar un mueble, por tipo de trabajo. Horas × tarifa se suma al costo del mueble en la pestaña Costeo."
        />
        Horas por etapa valorizadas en {{ baseCurrency }}. Total: <span class="font-semibold text-gray-800 dark:text-white/90">{{ format(total) }}</span>
      </p>
      <BaseButton v-if="canWrite" variant="primary" size="sm" icon="lucide:plus" class="w-full sm:w-auto" @click="openNew">Agregar mano de obra</BaseButton>
    </div>

    <LoadingState v-if="isLoading" class="py-10" />
    <div v-else class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <table class="w-full min-w-max border-collapse">
        <thead class="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th :class="[th, 'text-left']">Descripción</th>
            <th :class="[th, 'text-right']">Horas</th>
            <th :class="[th, 'text-right']">Tarifa/h</th>
            <th :class="[th, 'text-right']">Total</th>
            <th :class="[th, 'w-12']" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in entries" :key="l.id">
            <td :class="[td, 'text-gray-800 dark:text-white/90']">{{ l.description }}</td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ l.hours }}</td>
            <td :class="[td, 'text-right whitespace-nowrap tabular-nums']">{{ format(l.hourlyRate) }}</td>
            <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(l.lineTotal) }}</td>
            <td :class="[td, 'text-right']">
              <ActionsDropdown
                v-if="canWrite"
                :items="[
                  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(l) },
                  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => remove(l) },
                ]"
              />
            </td>
          </tr>
          <tr v-if="!entries.length">
            <td colspan="5" class="px-4 py-12 text-center text-sm text-gray-400">Sin mano de obra registrada para este mueble.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="open" :title="editingId ? 'Editar mano de obra' : 'Agregar mano de obra'" size="md" persistent>
      <form id="produccion-mano-obra-form" class="space-y-4" novalidate @submit.prevent="save">
        <FormSelect
          :model-value="form.laborRateId"
          :options="rateOptions"
          label="Tarifa del catálogo"
          help="Elija una tarifa de Costos › Mano de obra para llenar descripción y precio por hora. Si luego cambia la tarifa, esta línea conserva el precio de hoy."
          @update:model-value="onRateChange"
        />
        <FormInput v-model="form.description" label="Descripción" required :error="err('description')" />
        <div class="grid gap-4 sm:grid-cols-2">
          <FormInput
            v-model="form.hours"
            type="number"
            min="0"
            step="any"
            label="Horas"
            help="Horas para fabricar UN mueble en este trabajo. Use decimales: 1.5 = una hora y media."
            required
            :error="err('hours')"
          />
          <FormInput
            v-model="form.hourlyRate"
            type="number"
            min="0"
            step="any"
            :label="`Tarifa por hora (${baseCurrency})`"
            :help="`Cuánto cuesta una hora de este trabajo, en ${baseCurrency}. Ej.: 12.50.`"
            required
            :error="err('hourlyRate')"
          />
        </div>
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-mano-obra-form" variant="primary" icon="lucide:save" :loading="updateMut.isPending.value">Guardar</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
