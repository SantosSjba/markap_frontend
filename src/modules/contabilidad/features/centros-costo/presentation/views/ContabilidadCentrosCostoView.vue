<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import {
  useContabilidadCostCentersList,
  useContabilidadCreateDefaultCostCenters,
  useContabilidadDeactivateCostCenter,
  useContabilidadUpdateCostCenter,
} from '../composables/useContabilidadCostCenters'
import type { ContabilidadCostCenterDTO } from '../../domain/cost-center.types'
import { CENTROS_COSTO_COLUMN_HELP, CENTROS_COSTO_HELP, CENTROS_COSTO_KPI_HELP } from '../labels'
import ContabilidadCentroCostoFormModal from '../components/ContabilidadCentroCostoFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('contabilidad')

const allSearch = ref('')
const { data, isLoading, isError, error, refetch } = useContabilidadCostCentersList(allSearch)
const centers = computed(() => data.value ?? [])
const byId = computed(() => new Map(centers.value.map((c) => [c.id, c])))

type Row = ContabilidadCostCenterDTO & { depth: number; parentLabel: string }

/** Orden jerárquico: cada padre seguido de sus hijos. */
const ordered = computed<Row[]>(() => {
  const children = new Map<string | null, ContabilidadCostCenterDTO[]>()
  for (const c of centers.value) {
    const key = c.parentId && byId.value.has(c.parentId) ? c.parentId : null
    children.set(key, [...(children.get(key) ?? []), c])
  }
  const out: Row[] = []
  const walk = (parentId: string | null, depth: number) => {
    for (const c of (children.get(parentId) ?? []).sort((a, b) => a.code.localeCompare(b.code))) {
      const parent = c.parentId ? byId.value.get(c.parentId) : undefined
      out.push({ ...c, depth, parentLabel: parent ? `${parent.code} — ${parent.name}` : '—' })
      walk(c.id, depth + 1)
    }
  }
  walk(null, 0)
  return out
})

const searchInput = ref('')
const filterStatus = ref<'ACTIVE' | 'INACTIVE' | ''>('ACTIVE')
const statusOptions = [
  { value: 'ACTIVE', label: 'Activos' },
  { value: 'INACTIVE', label: 'Inactivos' },
  { value: '', label: 'Todos' },
]
const filtered = computed(() => {
  const q = searchInput.value.trim().toLowerCase()
  return ordered.value.filter((c) => {
    if (filterStatus.value === 'ACTIVE' && !c.isActive) return false
    if (filterStatus.value === 'INACTIVE' && c.isActive) return false
    return !q || `${c.code} ${c.name}`.toLowerCase().includes(q)
  })
})
const searching = computed(() => Boolean(searchInput.value.trim()))

const page = ref(1)
const pageSize = ref(20)
watch([searchInput, filterStatus], () => (page.value = 1))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const pagedRows = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

const stats = computed(() => ({
  total: centers.value.length,
  active: centers.value.filter((c) => c.isActive).length,
  roots: centers.value.filter((c) => !c.parentId).length,
  inactive: centers.value.filter((c) => !c.isActive).length,
}))

const columns: DataTableColumn[] = [
  { key: 'center', label: 'Centro de costo', help: CENTROS_COSTO_COLUMN_HELP.center, card: 'title' },
  { key: 'parent', label: 'Depende de', help: CENTROS_COSTO_COLUMN_HELP.parent },
  { key: 'status', label: 'Estado', help: CENTROS_COSTO_COLUMN_HELP.status },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
]

const formOpen = ref(false)
const editing = ref<ContabilidadCostCenterDTO | null>(null)
function openNew() {
  editing.value = null
  formOpen.value = true
}
function openEdit(c: ContabilidadCostCenterDTO) {
  editing.value = c
  formOpen.value = true
}

const { mutate: deactivate } = useContabilidadDeactivateCostCenter()
const { mutate: update } = useContabilidadUpdateCostCenter()
const { mutate: createDefaults, isPending: creatingDefaults } = useContabilidadCreateDefaultCostCenters()

async function confirmDeactivate(c: ContabilidadCostCenterDTO) {
  const ok = await markapAlert.confirmDanger({
    title: 'Desactivar centro de costo',
    text: `${c.code} — ${c.name} dejará de aparecer al registrar asientos. Su historial se conserva.`,
    confirmText: 'Desactivar',
  })
  if (ok) deactivate(c.id)
}

function rowActions(c: ContabilidadCostCenterDTO): ActionItem[] {
  const items: ActionItem[] = [{ label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(c) }]
  if (c.isActive) items.push({ label: 'Desactivar', icon: 'lucide:ban', separator: true, onClick: () => void confirmDeactivate(c) })
  else items.push({ label: 'Reactivar', icon: 'lucide:rotate-ccw', onClick: () => update({ id: c.id, body: { isActive: true } }) })
  return filterActions(items)
}

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `centros_costo_${toCalendarDateString()}`,
    sheetName: 'Centros de costo',
    columns: [
      { header: 'Código', key: 'code', width: 14 },
      { header: 'Nombre', key: 'name', width: 36 },
      { header: 'Depende de', key: 'parent', width: 36 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: filtered.value.map((c) => ({
      code: c.code,
      name: c.name,
      parent: c.parentLabel,
      status: c.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}

const asRow = (r: unknown) => r as Row
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Centros de costo" :help-items="CENTROS_COSTO_HELP.page">
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" @click="openNew">Nuevo centro</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Centros" :value="String(stats.total)" :help="CENTROS_COSTO_KPI_HELP.total" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:network" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Activos" :value="String(stats.active)" :help="CENTROS_COSTO_KPI_HELP.active" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Principales" :value="String(stats.roots)" :help="CENTROS_COSTO_KPI_HELP.roots" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:folder-tree" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivos" :value="String(stats.inactive)" :help="CENTROS_COSTO_KPI_HELP.inactive" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:archive" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard v-if="isError" padding="lg" class="block space-y-3 text-center">
      <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudieron cargar los centros de costo</p>
      <p class="text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <BaseCard v-else padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" row-key="id" empty-text="No hay centros de costo con estos filtros.">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="searchInput" placeholder="Buscar por código o nombre…" />
          </div>
          <div class="w-full shrink-0 sm:w-[175px]">
            <FormSelect v-model="filterStatus" :options="statusOptions" placeholder="Activos" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3">
            <div class="flex items-center gap-2" :style="{ paddingLeft: searching ? undefined : `${asRow(row).depth * 1.25}rem` }">
              <AppIcon v-if="asRow(row).depth > 0 && !searching" icon="lucide:corner-down-right" :size="14" class="shrink-0 text-gray-400" />
              <span class="font-mono text-xs text-brand-500 dark:text-brand-400">{{ asRow(row).code }}</span>
              <span class="text-sm text-gray-800 dark:text-white/90">{{ asRow(row).name }}</span>
            </div>
          </td>
          <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ asRow(row).parentLabel }}</td>
          <td class="px-4 py-3">
            <Badge :variant="asRow(row).isActive ? 'success' : 'neutral'">{{ asRow(row).isActive ? 'Activo' : 'Inactivo' }}</Badge>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="rowActions(asRow(row))" />
          </td>
        </template>
        <template #empty>
          <div v-if="!centers.length && canWrite" class="flex flex-col items-center gap-2">
            <div class="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
              Aún no hay centros de costo.
              <HelpTooltip title="Centros por defecto" :text="CENTROS_COSTO_HELP.defaults" />
            </div>
            <BaseButton variant="primary" size="sm" icon="lucide:wand-sparkles" :loading="creatingDefaults" @click="() => createDefaults()">
              Crear centros por defecto
            </BaseButton>
          </div>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination
          :current-page="page"
          :total-pages="totalPages"
          :total-items="filtered.length"
          :page-size="pageSize"
          show-page-size
          @update:current-page="page = $event"
          @update:page-size="(s) => { pageSize = s; page = 1 }"
        />
      </div>
    </BaseCard>

    <ContabilidadCentroCostoFormModal v-model:open="formOpen" :center="editing" :centers="centers" />
  </div>
</template>
