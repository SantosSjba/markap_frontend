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
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExtraCostMutations, useProduccionExtraCostsList } from '../composables/useProduccionCosts'
import type { ProduccionExtraCostCatalogItem } from '../../domain/costs.types'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'

const { canWrite, filterActions } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)

const { data: result, isLoading } = useProduccionExtraCostsList(
  computed(() => ({ page: 1, limit: 100, search: debouncedSearch.value.trim() || undefined })),
)
const { create, update, remove } = useExtraCostMutations()
const rows = computed(() => result.value?.data ?? [])
const activeCount = computed(() => rows.value.filter((r) => r.isActive).length)

const showModal = ref(false)
const editing = ref<ProduccionExtraCostCatalogItem | null>(null)
const form = ref({ name: '', defaultAmount: '' as number | '', description: '', isActive: true })
const submitted = ref(false)
const saving = computed(() => create.isPending.value || update.isPending.value)
const errors = computed(() => ({
  name: form.value.name.trim() ? '' : 'Ingrese el concepto',
  defaultAmount: form.value.defaultAmount !== '' && Number(form.value.defaultAmount) >= 0 ? '' : 'Ingrese un monto válido',
}))

const columns = [
  { key: 'name', label: 'Concepto', align: 'left' as const },
  { key: 'defaultAmount', label: 'Monto ref.', help: 'Monto sugerido por mueble. Al costear se copia y se puede cambiar.', align: 'left' as const },
  { key: 'description', label: 'Descripción', align: 'left' as const },
  { key: 'status', label: 'Estado', align: 'left' as const },
  { key: 'actions', label: '', align: 'right' as const },
]

function openNew() {
  editing.value = null
  form.value = { name: '', defaultAmount: '', description: '', isActive: true }
  submitted.value = false
  showModal.value = true
}
function openEdit(r: ProduccionExtraCostCatalogItem) {
  editing.value = r
  form.value = { name: r.name, defaultAmount: r.defaultAmount, description: r.description ?? '', isActive: r.isActive }
  submitted.value = false
  showModal.value = true
}

async function save() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const payload = {
    name: form.value.name.trim(),
    defaultAmount: Number(form.value.defaultAmount),
    description: form.value.description.trim() || null,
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

async function del(r: ProduccionExtraCostCatalogItem) {
  const ok = await markapAlert.confirmDanger({ title: '¿Eliminar concepto?', text: r.name, confirmText: 'Eliminar' })
  if (!ok) return
  try {
    await remove.mutateAsync(r.id)
  } catch {
    void 0
  }
}

const getActions = (r: ProduccionExtraCostCatalogItem) => [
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
const avgAmount = computed(() => {
  const act = rows.value.filter((r) => r.isActive)
  return act.length ? act.reduce((sum, r) => sum + r.defaultAmount, 0) / act.length : null
})
const inactiveCount = computed(() => rows.value.length - activeCount.value)
const topAmount = computed(() =>
  rows.value
    .filter((r) => r.isActive)
    .reduce<ProduccionExtraCostCatalogItem | null>((top, r) => (!top || r.defaultAmount > top.defaultAmount ? r : top), null),
)

const { isExporting, exportToExcel } = useExcelExport()
async function handleExport() {
  await exportToExcel({
    fileName: `produccion_gastos_${toCalendarDateString()}`,
    sheetName: 'Gastos',
    columns: [
      { header: 'Concepto', key: 'name', width: 28 },
      { header: `Monto ref. (${baseCurrency.value})`, key: 'defaultAmount', width: 16 },
      { header: 'Descripción', key: 'description', width: 36 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: rows.value.map((r) => ({
      name: r.name,
      defaultAmount: r.defaultAmount,
      description: r.description ?? '',
      status: r.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Gastos adicionales" subtitle="Catálogo de gastos reutilizables en el costeo (transporte, embalaje, etc.).">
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
            Nuevo concepto
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatsCard compact title="Conceptos activos" :value="String(activeCount)" :subtitle="`de ${rows.length}`">
        <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivos" :value="String(inactiveCount)" subtitle="no se ofrecen al costear">
        <template #icon><AppIcon icon="lucide:archive" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Monto ref. promedio" help="Promedio de los montos sugeridos de los conceptos activos." :value="avgAmount == null ? '—' : format(avgAmount)" :subtitle="baseCurrency">
        <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Monto ref. máximo" :value="topAmount ? format(topAmount.defaultAmount) : '—'" :subtitle="topAmount?.name ?? baseCurrency">
        <template #icon><AppIcon icon="lucide:trending-up" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" empty-text="Sin gastos en catálogo." row-key="id">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="searchInput" placeholder="Buscar concepto…" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 font-medium text-gray-800 dark:text-white/90">{{ (row as ProduccionExtraCostCatalogItem).name }}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm tabular-nums">{{ format((row as ProduccionExtraCostCatalogItem).defaultAmount) }}</td>
          <td class="max-w-[240px] truncate px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
            {{ (row as ProduccionExtraCostCatalogItem).description ?? '—' }}
          </td>
          <td class="px-4 py-3 text-sm">
            <Badge :variant="(row as ProduccionExtraCostCatalogItem).isActive ? 'success' : 'neutral'">
              {{ (row as ProduccionExtraCostCatalogItem).isActive ? 'Activo' : 'Inactivo' }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="filterActions(getActions(row as ProduccionExtraCostCatalogItem))" />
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

    <BaseModal v-model="showModal" :title="editing ? 'Editar gasto' : 'Nuevo gasto'" size="md" persistent>
      <form id="produccion-gasto-catalogo-form" class="space-y-4" novalidate @submit.prevent="save">
        <FormInput v-model="form.name" label="Concepto" required :error="submitted ? errors.name : ''" />
        <FormInput
          v-model="form.defaultAmount"
          type="number"
          min="0"
          step="any"
          :label="`Monto de referencia (${baseCurrency})`"
          :help="`Monto sugerido por mueble, en ${baseCurrency}. Al costear un mueble se copia y se puede cambiar; editarlo aquí no cambia los muebles ya costeados.`"
          required
          :error="submitted ? errors.defaultAmount : ''"
        />
        <FormTextarea v-model="form.description" label="Descripción" :rows="2" />
        <FormCheckbox
          v-model="form.isActive"
          label="Activo"
          help="Los conceptos inactivos no se ofrecen al costear muebles, pero no se borran."
        />
      </form>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="showModal = false">Cancelar</BaseButton>
          <BaseButton v-if="canWrite" type="submit" form="produccion-gasto-catalogo-form" variant="primary" icon="lucide:save" :loading="saving">
            Guardar
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
