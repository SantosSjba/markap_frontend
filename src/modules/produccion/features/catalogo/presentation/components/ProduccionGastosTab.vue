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
  useProduccionExtraCostsList,
  useProduccionFurnitureCosting,
  useUpdateProduccionFurnitureCosting,
} from '../../../costos/presentation/composables/useProduccionCosts'
import type { CostingExtraLine } from '../../../costos/domain/costs.types'
/** ProduccionGastosTab — gastos adicionales del mueble (transporte, embalaje…), en moneda base. */

const props = defineProps<{ furnitureId: string; canWrite?: boolean }>()
const fid = computed(() => props.furnitureId)
const { format, baseCurrency } = useProduccionMoney()
const { data: costing, isLoading } = useProduccionFurnitureCosting(fid)
const { data: catalog } = useProduccionExtraCostsList(ref({ page: 1, limit: 100, isActive: true }))
const updateMut = useUpdateProduccionFurnitureCosting(fid)

const entries = computed(() => costing.value?.extraExpenses ?? [])
const total = computed(() => entries.value.reduce((s, e) => s + e.amount, 0))
const catalogOptions = computed(() => [
  { value: '', label: 'Manual' },
  ...(catalog.value?.data ?? []).map((c) => ({ value: c.id, label: c.name })),
])

const open = ref(false)
const editingId = ref<string | null>(null)
const form = ref({ catalogItemId: '', description: '', amount: '' as number | '' })
const submitted = ref(false)

const errors = computed(() => ({
  description: form.value.description.trim() ? '' : 'Ingrese el concepto',
  amount: form.value.amount !== '' && Number(form.value.amount) >= 0 ? '' : 'Ingrese un monto válido',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

function openNew() {
  editingId.value = null
  form.value = { catalogItemId: '', description: '', amount: '' }
  submitted.value = false
  open.value = true
}
function openEdit(e: CostingExtraLine) {
  editingId.value = e.id
  form.value = { catalogItemId: e.catalogItemId ?? '', description: e.description, amount: e.amount }
  submitted.value = false
  open.value = true
}
function onCatalogChange(id: string | number | null) {
  const itemId = id == null ? '' : String(id)
  form.value.catalogItemId = itemId
  const c = catalog.value?.data.find((x) => x.id === itemId)
  if (c) {
    form.value.description = c.name
    form.value.amount = c.defaultAmount
  }
}

const toInput = (e: Pick<CostingExtraLine, 'catalogItemId' | 'description' | 'amount'>) => ({
  catalogItemId: e.catalogItemId || null,
  description: e.description,
  amount: e.amount,
})

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const edited = {
    catalogItemId: form.value.catalogItemId || null,
    description: form.value.description.trim(),
    amount: Number(form.value.amount),
  }
  const next = entries.value.map((e) => (e.id === editingId.value ? edited : toInput(e)))
  if (!editingId.value) next.push(edited)
  try {
    await updateMut.mutateAsync({ extraExpenses: next })
    open.value = false
  } catch {
    void 0
  }
}

async function remove(e: CostingExtraLine) {
  const ok = await markapAlert.confirmDanger({ title: '¿Quitar gasto?', text: e.description, confirmText: 'Quitar' })
  if (!ok) return
  try {
    await updateMut.mutateAsync({ extraExpenses: entries.value.filter((x) => x.id !== e.id).map(toInput) })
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
          text="Otros costos por cada mueble que no son material ni mano de obra (embalaje, transporte, tapizado externo). Se suman en la pestaña Costeo."
        />
        Gastos adicionales en {{ baseCurrency }}. Total: <span class="font-semibold text-gray-800 dark:text-white/90">{{ format(total) }}</span>
      </p>
      <BaseButton v-if="canWrite" variant="primary" size="sm" icon="lucide:plus" class="w-full sm:w-auto" @click="openNew">Agregar gasto</BaseButton>
    </div>

    <LoadingState v-if="isLoading" class="py-10" />
    <div v-else class="overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <table class="w-full min-w-max border-collapse">
        <thead class="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th :class="[th, 'text-left']">Concepto</th>
            <th :class="[th, 'text-right']">Monto</th>
            <th :class="[th, 'w-12']" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in entries" :key="e.id">
            <td :class="[td, 'text-gray-800 dark:text-white/90']">{{ e.description }}</td>
            <td :class="[td, 'text-right font-medium whitespace-nowrap tabular-nums']">{{ format(e.amount) }}</td>
            <td :class="[td, 'text-right']">
              <ActionsDropdown
                v-if="canWrite"
                :items="[
                  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(e) },
                  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => remove(e) },
                ]"
              />
            </td>
          </tr>
          <tr v-if="!entries.length">
            <td colspan="3" class="px-4 py-12 text-center text-sm text-gray-400">Sin gastos adicionales para este mueble.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal v-model="open" :title="editingId ? 'Editar gasto' : 'Agregar gasto'" size="md" persistent>
      <form id="produccion-gasto-form" class="space-y-4" novalidate @submit.prevent="save">
        <FormSelect
          :model-value="form.catalogItemId"
          :options="catalogOptions"
          label="Del catálogo de gastos"
          help="Elija un gasto de Costos › Gastos adicionales para llenar concepto y monto sugerido. Con «Manual» los escribe usted."
          @update:model-value="onCatalogChange"
        />
        <FormInput v-model="form.description" label="Concepto" required :error="err('description')" />
        <FormInput
          v-model="form.amount"
          type="number"
          min="0"
          step="any"
          :label="`Monto (${baseCurrency})`"
          :help="`Costo de este gasto por UN mueble, en ${baseCurrency}.`"
          required
          :error="err('amount')"
        />
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
          <BaseButton type="submit" form="produccion-gasto-form" variant="primary" icon="lucide:save" :loading="updateMut.isPending.value">Guardar</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
