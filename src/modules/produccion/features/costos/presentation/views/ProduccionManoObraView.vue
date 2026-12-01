<script setup lang="ts">
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import { toCalendarDateString } from '@shared/utils/formatters'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useLaborRateMutations, useProduccionLaborRatesList } from '../composables/useProduccionCosts'
import { LABOR_STAGES } from '../labels'
import type { ProduccionLaborRate } from '../../domain/costs.types'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)

const { data: result, isLoading } = useProduccionLaborRatesList(
  computed(() => ({ page: 1, limit: 100, search: debouncedSearch.value.trim() || undefined })),
)
const { create, update, remove } = useLaborRateMutations()
const rows = computed(() => result.value?.data ?? [])
const activeCount = computed(() => rows.value.filter((r) => r.isActive).length)
const avgRate = computed(() => {
  const act = rows.value.filter((r) => r.isActive)
  return act.length ? act.reduce((s, r) => s + r.hourlyRate, 0) / act.length : null
})

const showModal = ref(false)
const editing = ref<ProduccionLaborRate | null>(null)
const form = ref({ name: '', stage: LABOR_STAGES[0] as string, hourlyRate: '' as number | '', isActive: true })
const submitted = ref(false)
const saving = computed(() => create.isPending.value || update.isPending.value)
const errors = computed(() => ({
  name: form.value.name.trim() ? '' : 'Ingrese el nombre',
  hourlyRate: form.value.hourlyRate !== '' && Number(form.value.hourlyRate) >= 0 ? '' : 'Ingrese una tarifa válida',
}))

const columns = [
  { key: 'name', label: 'Nombre', align: 'left' as const },
  { key: 'stage', label: 'Etapa', align: 'left' as const },
  { key: 'hourlyRate', label: 'Tarifa/h', align: 'left' as const },
  { key: 'status', label: 'Estado', align: 'left' as const },
  { key: 'actions', label: '', align: 'right' as const },
]

function openNew() {
  editing.value = null
  form.value = { name: '', stage: LABOR_STAGES[0], hourlyRate: '', isActive: true }
  submitted.value = false
  showModal.value = true
}
function openEdit(r: ProduccionLaborRate) {
  editing.value = r
  form.value = { name: r.name, stage: r.stage, hourlyRate: r.hourlyRate, isActive: r.isActive }
  submitted.value = false
  showModal.value = true
}

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const payload = {
    name: form.value.name.trim(),
    stage: form.value.stage,
    hourlyRate: Number(form.value.hourlyRate),
    isActive: form.value.isActive,
  }
  try {
    if (editing.value) await update.mutateAsync({ id: editing.value.id, payload })
    else await create.mutateAsync(payload)
    showModal.value = false
  } catch {
    void 0
  }
}

async function del(r: ProduccionLaborRate) {
  const ok = await markapAlert.confirmDanger({ title: '¿Eliminar tarifa?', text: r.name, confirmText: 'Eliminar' })
  if (!ok) return
  try {
    await remove.mutateAsync(r.id)
  } catch {
    void 0
  }
}

const getActions = (r: ProduccionLaborRate) => [
  { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(r) },
  { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, onClick: () => del(r) },
]

// Paginación en el cliente sobre las filas ya cargadas (los KPIs usan todas)
const page = ref(1)
const pageSize = ref(10)
watch(debouncedSearch, () => {
  page.value = 1
})
const pagedRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const paginationProps = computed(() => {
  const totalPages = Math.max(1, Math.ceil(rows.value.length / pageSize.value))
  return {
    currentPage: page.value,
    totalPages,
    totalItems: rows.value.length,
    pageSize: pageSize.value,
    hasPrevPage: page.value > 1,
    hasNextPage: page.value < totalPages,
  }
})
const onPageSize = (size: number) => {
  pageSize.value = size
  page.value = 1
}
const stagesCovered = computed(() => new Set(rows.value.filter((r) => r.isActive).map((r) => r.stage)).size)
const topRate = computed(() =>
  rows.value.filter((r) => r.isActive).reduce<ProduccionLaborRate | null>((top, r) => (!top || r.hourlyRate > top.hourlyRate ? r : top), null),
)

const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  await exportToExcel({
    fileName: `produccion_mano_obra_${toCalendarDateString()}`,
    sheetName: 'Mano de obra',
    columns: [
      { header: 'Nombre', key: 'name', width: 28 },
      { header: 'Etapa', key: 'stage', width: 18 },
      { header: `Tarifa/h (${baseCurrency.value})`, key: 'hourlyRate', width: 16 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: rows.value.map((r) => ({
      name: r.name,
      stage: r.stage,
      hourlyRate: r.hourlyRate,
      status: r.isActive ? 'Activa' : 'Inactiva',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Mano de obra" subtitle="Tarifas por etapa para calcular el costeo de muebles.">
      <template #actions>
        <div class="flex flex-wrap gap-2 w-full sm:w-auto">
          <BaseButton
            variant="outline"
            class="flex items-center gap-2 flex-1 sm:flex-none justify-center"
            :loading="isExporting"
            title="Exportar a Excel"
            @click="handleExport"
          >
            <ExcelIcon class="w-5 h-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" class="flex items-center gap-2 flex-1 sm:flex-none justify-center" @click="openNew">
            <AppIcon icon="lucide:plus" :size="18" />
            Nueva tarifa
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Tarifas activas" :value="String(activeCount)" :subtitle="`de ${rows.length}`">
        <template #icon><AppIcon icon="lucide:hammer" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Tarifa/h promedio" help="Promedio simple de las tarifas por hora activas." :value="avgRate == null ? '—' : format(avgRate)" :subtitle="baseCurrency">
        <template #icon><AppIcon icon="lucide:clock" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Etapas cubiertas" help="Cuántas etapas del taller tienen al menos una tarifa activa." :value="String(stagesCovered)" subtitle="con tarifa activa">
        <template #icon><AppIcon icon="lucide:layers" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Tarifa/h máxima" :value="topRate ? format(topRate.hourlyRate) : '—'" :subtitle="topRate?.name ?? baseCurrency">
        <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" empty-text="Sin tarifas definidas." row-key="id">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="searchInput" placeholder="Buscar tarifa…" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 font-medium text-gray-800 dark:text-white/90">{{ (row as ProduccionLaborRate).name }}</td>
          <td class="px-4 py-3 text-sm">{{ (row as ProduccionLaborRate).stage }}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm tabular-nums">{{ format((row as ProduccionLaborRate).hourlyRate) }}</td>
          <td class="px-4 py-3 text-sm">
            <Badge :variant="(row as ProduccionLaborRate).isActive ? 'success' : 'neutral'">
              {{ (row as ProduccionLaborRate).isActive ? 'Activa' : 'Inactiva' }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="filterActions(getActions(row as ProduccionLaborRate))" />
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination
          v-bind="paginationProps"
          :show-page-size="true"
          @update:current-page="(p: number) => (page = p)"
          @update:page-size="onPageSize"
        />
      </div>
    </BaseCard>

    <BaseModal v-model="showModal" :title="editing ? 'Editar tarifa' : 'Nueva tarifa'" size="md" persistent>
      <form id="produccion-tarifa-form" class="space-y-4" novalidate @submit.prevent="save">
        <FormInput v-model="form.name" label="Nombre" required :error="submitted ? errors.name : ''" />
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect
            v-model="form.stage"
            :options="LABOR_STAGES.map((x) => ({ value: x, label: x }))"
            label="Etapa"
            help="Tipo de trabajo del taller al que corresponde la tarifa. Ayuda a ubicarla al costear un mueble o registrar horas."
          />
          <FormInput
            v-model="form.hourlyRate"
            type="number"
            min="0"
            step="any"
            :label="`Tarifa por hora (${baseCurrency})`"
            :help="`Cuánto cuesta una hora de este trabajo, en ${baseCurrency}. Ej.: 12.50. Cambiarla no modifica muebles ni horas ya registradas.`"
            required
            :error="submitted ? errors.hourlyRate : ''"
          />
        </div>
        <FormCheckbox
          v-model="form.isActive"
          label="Activa"
          help="Las tarifas inactivas no se ofrecen al costear muebles ni al registrar horas, pero no se borran."
        />
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="showModal = false">Cancelar</BaseButton>
          <BaseButton v-if="canWrite" type="submit" form="produccion-tarifa-form" variant="primary" icon="lucide:save" :loading="saving">
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
