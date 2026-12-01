<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import {
  useContabilidadAccountsTree,
  useContabilidadDeactivateAccount,
  useContabilidadUpdateAccount,
} from '../composables/useContabilidadAccounts'
import {
  CONTABILIDAD_ACCOUNT_TYPE_LABELS,
  CONTABILIDAD_ACCOUNT_TYPE_OPTIONS,
  CONTABILIDAD_ACCOUNT_LEVEL_LABELS,
  accountLevelLabel,
  accountNatureLabel,
  chartVersionLabel,
  type ContabilidadAccountDTO,
} from '../../domain/account.types'
import {
  buildVisibleAccountRows,
  collectExpandableIds,
  filterAccounts,
  hasListFilters,
  pruneInactive,
  type VisibleAccountRow,
} from '../../domain/account-tree.utils'
import { PLAN_CUENTAS_COLUMN_HELP, PLAN_CUENTAS_HELP, PLAN_CUENTAS_KPI_HELP } from '../labels'
import ContabilidadCuentaFormModal from '../components/ContabilidadCuentaFormModal.vue'
import ContabilidadImportPcgeModal from '../components/ContabilidadImportPcgeModal.vue'

const { canWrite, filterActions } = useApplicationAccess('contabilidad')

const allSearch = ref('')
const { data, isLoading, isError, error, refetch } = useContabilidadAccountsTree(allSearch)

const flat = computed<ContabilidadAccountDTO[]>(() => data.value?.flat ?? [])
const typeLabels = computed(() => ({ ...CONTABILIDAD_ACCOUNT_TYPE_LABELS, ...(data.value?.accountTypeLabels ?? {}) }))
const typeLabel = (t: string) => typeLabels.value[t] ?? 'Sin tipo'
const chartLabel = computed(() => chartVersionLabel(data.value?.chartVersion))

// ── Filtros ──
const searchInput = ref('')
const search = useDebouncedRef(searchInput, 250)
const filterType = ref('')
const filterLevel = ref('')
const filterKind = ref('')
const showInactive = ref(false)
const filters = computed(() => ({
  search: search.value,
  accountType: filterType.value,
  level: filterLevel.value,
  kind: filterKind.value,
  showInactive: showInactive.value,
}))

const viewModes = [
  { id: 'tree', label: 'Árbol', icon: 'lucide:list-tree' },
  { id: 'list', label: 'Lista', icon: 'lucide:list' },
] as const
type ViewMode = (typeof viewModes)[number]['id']
const viewMode = ref<ViewMode>('tree')
const treeMode = computed(() => viewMode.value === 'tree' && !hasListFilters(filters.value))

const typeOptions = [{ value: '', label: 'Todos los tipos' }, ...CONTABILIDAD_ACCOUNT_TYPE_OPTIONS]
const levelOptions = [
  { value: '', label: 'Todos los niveles' },
  ...Object.entries(CONTABILIDAD_ACCOUNT_LEVEL_LABELS).map(([value, label]) => ({ value, label })),
]
const kindOptions = [
  { value: '', label: 'Títulos y movimiento' },
  { value: 'MOVEMENT', label: 'Solo de movimiento' },
  { value: 'TITLE', label: 'Solo títulos' },
]

// ── Árbol ──
const expandedIds = ref<Set<string>>(new Set())
watch(
  () => data.value?.tree,
  (tree) => {
    if (!tree?.length || expandedIds.value.size > 0) return
    expandedIds.value = new Set(collectExpandableIds(tree).slice(0, 3))
  },
  { immediate: true },
)
function toggleExpand(id: string) {
  const next = new Set(expandedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedIds.value = next
}
const expandAll = () => (expandedIds.value = new Set(collectExpandableIds(data.value?.tree ?? [])))
const collapseAll = () => (expandedIds.value = new Set())

const rows = computed<VisibleAccountRow[]>(() => {
  if (treeMode.value) {
    const tree = showInactive.value ? (data.value?.tree ?? []) : pruneInactive(data.value?.tree ?? [])
    return buildVisibleAccountRows(tree, expandedIds.value, false)
  }
  return filterAccounts(flat.value, filters.value).map((a) => ({ ...a, depth: 0, hasChildren: false }))
})

// ── Paginación (cliente) ──
const page = ref(1)
const pageSize = ref(50)
watch([filters, viewMode], () => (page.value = 1), { deep: true })
const totalPages = computed(() => Math.max(1, Math.ceil(rows.value.length / pageSize.value)))
const pagedRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

// ── KPIs ──
const stats = computed(() => {
  const active = flat.value.filter((a) => a.isActive)
  return {
    total: active.length,
    movement: active.filter((a) => a.isMovement).length,
    withMovements: flat.value.filter((a) => a.hasMovements).length,
    inactive: flat.value.length - active.length,
  }
})

const columns = computed<DataTableColumn[]>(() => [
  { key: 'account', label: 'Cuenta', help: PLAN_CUENTAS_COLUMN_HELP.account, card: 'title' },
  { key: 'type', label: 'Tipo', help: PLAN_CUENTAS_COLUMN_HELP.type },
  { key: 'nature', label: 'Naturaleza', help: PLAN_CUENTAS_COLUMN_HELP.nature },
  { key: 'kind', label: 'Clase', help: PLAN_CUENTAS_COLUMN_HELP.kind },
  { key: 'origin', label: 'Origen', help: PLAN_CUENTAS_COLUMN_HELP.origin },
  { key: 'status', label: 'Estado', help: PLAN_CUENTAS_COLUMN_HELP.status },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
])

// ── Formularios ──
const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const formAccount = ref<ContabilidadAccountDTO | null>(null)
const formParent = ref<ContabilidadAccountDTO | null>(null)
const importOpen = ref(false)

const destinationOptions = computed(() =>
  flat.value
    .filter((a) => a.isActive && a.isMovement && a.code.startsWith('9'))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((a) => ({ value: a.code, label: `${a.code} — ${a.name}` })),
)

function openCreate(parent: ContabilidadAccountDTO) {
  formMode.value = 'create'
  formAccount.value = null
  formParent.value = parent
  formOpen.value = true
}
function openEdit(account: ContabilidadAccountDTO) {
  formMode.value = 'edit'
  formAccount.value = account
  formParent.value = null
  formOpen.value = true
}
function onSaved() {
  if (formParent.value) expandedIds.value = new Set([...expandedIds.value, formParent.value.id])
}

const { mutate: deactivateAccount } = useContabilidadDeactivateAccount()
const { mutate: updateAccount } = useContabilidadUpdateAccount()

async function confirmDeactivate(account: ContabilidadAccountDTO) {
  const ok = await markapAlert.confirmDanger({
    title: 'Desactivar cuenta',
    text: `La cuenta ${account.code} — ${account.name} dejará de aparecer al registrar asientos. Su historial se conserva.`,
    confirmText: 'Desactivar',
  })
  if (ok) deactivateAccount(account.id)
}

function rowActions(row: ContabilidadAccountDTO): ActionItem[] {
  const items: ActionItem[] = []
  if (!row.isMovement && row.isActive) {
    items.push({ label: 'Agregar subcuenta', icon: 'lucide:plus', onClick: () => openCreate(row) })
  }
  items.push({ label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(row) })
  if (row.isActive && !row.isSystem) {
    items.push({ label: 'Desactivar', icon: 'lucide:ban', separator: true, onClick: () => void confirmDeactivate(row) })
  }
  if (!row.isActive) {
    items.push({
      label: 'Reactivar',
      icon: 'lucide:rotate-ccw',
      onClick: () => updateAccount({ id: row.id, body: { isActive: true } }),
    })
  }
  return filterActions(items)
}

// ── Exportar ──
const { exportToExcel, isExporting } = useExcelExport()
function exportPlan() {
  const list = filterAccounts(flat.value, filters.value)
  void exportToExcel({
    fileName: `plan_cuentas_${toCalendarDateString()}`,
    sheetName: 'Plan de cuentas',
    columns: [
      { header: 'Código', key: 'code', width: 12 },
      { header: 'Nombre', key: 'name', width: 50 },
      { header: 'Nivel', key: 'level', width: 16 },
      { header: 'Tipo', key: 'type', width: 26 },
      { header: 'Naturaleza', key: 'nature', width: 16 },
      { header: 'Clase', key: 'kind', width: 12 },
      { header: 'Destino analítico', key: 'destination', width: 16 },
      { header: 'Con movimientos', key: 'hasMovements', width: 16 },
      { header: 'Origen', key: 'origin', width: 12 },
      { header: 'Estado', key: 'status', width: 10 },
      { header: 'Versión', key: 'version', width: 12 },
    ],
    rows: list.map((a) => ({
      code: a.code,
      name: a.name,
      level: accountLevelLabel(a.level),
      type: typeLabel(a.accountType),
      nature: accountNatureLabel(a.accountType),
      kind: a.isMovement ? 'Movimiento' : 'Título',
      destination: a.analyticalDestinationCode ?? '',
      hasMovements: a.hasMovements ? 'Sí' : 'No',
      origin: a.isSystem ? 'Sistema' : 'Propia',
      status: a.isActive ? 'Activa' : 'Inactiva',
      version: chartVersionLabel(a.chartVersion),
    })),
  })
}

const asRow = (r: unknown) => r as VisibleAccountRow
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Plan de cuentas" :help-items="PLAN_CUENTAS_HELP.page">
      <template #badges>
        <Badge variant="info">{{ chartLabel }}</Badge>
      </template>
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" @click="exportPlan">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:download" @click="importOpen = true">
            Importar PCGE
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Cuentas activas" :value="stats.total.toLocaleString('es-PE')" :help="PLAN_CUENTAS_KPI_HELP.total" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:list-tree" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="De movimiento" :value="stats.movement.toLocaleString('es-PE')" :help="PLAN_CUENTAS_KPI_HELP.movement" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:arrow-left-right" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Con asientos" :value="stats.withMovements.toLocaleString('es-PE')" :help="PLAN_CUENTAS_KPI_HELP.withMovements" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:lock" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivas" :value="stats.inactive.toLocaleString('es-PE')" :help="PLAN_CUENTAS_KPI_HELP.inactive" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:archive" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard v-if="isError" padding="lg" class="block space-y-3 text-center">
      <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudo cargar el plan de cuentas</p>
      <p class="text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <BaseCard v-else padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" row-key="id" empty-text="No hay cuentas con estos filtros.">
        <template #toolbar>
          <div class="flex w-full flex-col gap-3">
            <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div class="min-w-0 flex-1">
                <SearchInput v-model="searchInput" placeholder="Buscar por código o nombre…" />
              </div>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex lg:shrink-0">
                <FormSelect v-model="filterType" class="lg:w-[200px]" :options="typeOptions" placeholder="Todos los tipos" />
                <FormSelect v-model="filterLevel" class="lg:w-[170px]" :options="levelOptions" placeholder="Todos los niveles" />
                <FormSelect v-model="filterKind" class="lg:w-[190px]" :options="kindOptions" placeholder="Títulos y movimiento" />
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div class="flex min-w-0 flex-wrap items-center gap-2">
                <BaseTabs v-model="viewMode" :tabs="viewModes" variant="segmented" />
                <div v-if="treeMode" class="flex items-center gap-1">
                  <BaseButton variant="ghost" size="sm" icon="lucide:chevrons-down-up" @click="collapseAll">Colapsar</BaseButton>
                  <BaseButton variant="ghost" size="sm" icon="lucide:chevrons-up-down" @click="expandAll">Expandir</BaseButton>
                </div>
                <span v-else-if="viewMode === 'tree'" class="text-theme-xs text-gray-400">Con filtros se muestra la lista</span>
              </div>
              <FormCheckbox v-model="showInactive" label="Mostrar inactivas" />
            </div>
          </div>
        </template>
        <template #row="{ row }">
          <td class="min-w-64 px-4 py-2.5" :class="!asRow(row).isActive && 'opacity-60'">
            <!-- El código no se parte ni se recorta; el nombre baja de línea si no cabe -->
            <div class="flex items-start gap-1" :style="{ paddingLeft: treeMode ? `${asRow(row).depth * 1.25}rem` : undefined }">
              <IconButton
                v-if="treeMode && asRow(row).hasChildren"
                :icon="expandedIds.has(asRow(row).id) ? 'lucide:chevron-down' : 'lucide:chevron-right'"
                :label="expandedIds.has(asRow(row).id) ? 'Contraer' : 'Expandir'"
                @click="toggleExpand(asRow(row).id)"
              />
              <span v-else-if="treeMode" class="w-5 shrink-0" />
              <span class="mr-2 shrink-0 pt-0.5 font-mono text-xs whitespace-nowrap text-brand-500 dark:text-brand-400">{{ asRow(row).code }}</span>
              <span class="min-w-0 text-sm break-words text-gray-800 dark:text-white/90" :class="!asRow(row).isMovement && 'font-medium'">{{ asRow(row).name }}</span>
            </div>
          </td>
          <td class="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">{{ typeLabel(asRow(row).accountType) }}</td>
          <td class="px-4 py-2.5 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">{{ accountNatureLabel(asRow(row).accountType) }}</td>
          <td class="px-4 py-2.5">
            <Badge :variant="asRow(row).isMovement ? 'primary' : 'neutral'">{{ asRow(row).isMovement ? 'Movimiento' : 'Título' }}</Badge>
          </td>
          <td class="px-4 py-2.5">
            <Badge :variant="asRow(row).isSystem ? 'neutral' : 'info'">{{ asRow(row).isSystem ? 'Sistema' : 'Propia' }}</Badge>
          </td>
          <td class="px-4 py-2.5">
            <div class="flex flex-wrap gap-1">
              <Badge :variant="asRow(row).isActive ? 'success' : 'neutral'">{{ asRow(row).isActive ? 'Activa' : 'Inactiva' }}</Badge>
              <Badge v-if="asRow(row).hasMovements" variant="warning">Con asientos</Badge>
            </div>
          </td>
          <td class="px-4 py-2.5 text-right">
            <ActionsDropdown :items="rowActions(asRow(row))" />
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination
          :current-page="page"
          :total-pages="totalPages"
          :total-items="rows.length"
          :page-size="pageSize"
          :page-size-options="[25, 50, 100, 200]"
          show-page-size
          @update:current-page="page = $event"
          @update:page-size="(s) => { pageSize = s; page = 1 }"
        />
      </div>
    </BaseCard>

    <ContabilidadCuentaFormModal
      v-model:open="formOpen"
      :mode="formMode"
      :account="formAccount"
      :parent="formParent"
      :destination-options="destinationOptions"
      @saved="onSaved"
    />
    <ContabilidadImportPcgeModal v-model:open="importOpen" />
  </div>
</template>
