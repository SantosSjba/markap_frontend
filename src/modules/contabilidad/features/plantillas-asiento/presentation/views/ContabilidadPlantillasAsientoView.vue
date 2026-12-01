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
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { toCalendarDateString } from '@shared/utils/formatters'
import { formatAmount } from '../../../../presentation/utils/contabilidad-format'
import { useContabilidadAccountsTree } from '../../../plan-cuentas/presentation/composables/useContabilidadAccounts'
import { useContabilidadCostCentersList } from '../../../centros-costo/presentation/composables/useContabilidadCostCenters'
import { flattenMovementAccounts } from '../../../asientos/domain/journal.utils'
import {
  useContabilidadDeleteJournalTemplate,
  useContabilidadJournalTemplates,
  useContabilidadUpdateJournalTemplate,
} from '../composables/useContabilidadJournalTemplates'
import type { ContabilidadJournalTemplateDTO } from '../../domain/journal-template.types'
import { PLANTILLAS_COLUMN_HELP, PLANTILLAS_HELP, PLANTILLAS_KPI_HELP } from '../labels'
import ContabilidadPlantillaFormModal from '../components/ContabilidadPlantillaFormModal.vue'

const { canWrite, filterActions } = useApplicationAccess('contabilidad')

const { data, isLoading, isError, error, refetch } = useContabilidadJournalTemplates()
const templates = computed(() => data.value?.templates ?? [])

const emptySearch = ref('')
const { data: accountsData } = useContabilidadAccountsTree(emptySearch)
const { data: costCenters } = useContabilidadCostCentersList(emptySearch)
const accountOptions = computed(() => flattenMovementAccounts(accountsData.value?.tree ?? []))
const costCenterOptions = computed(() => [
  { value: '', label: 'Sin centro de costo' },
  ...(costCenters.value ?? []).filter((cc) => cc.isActive).map((cc) => ({ value: cc.id, label: `${cc.code} — ${cc.name}` })),
])

const debitTotal = (t: ContabilidadJournalTemplateDTO) => t.lines.reduce((s, l) => s + (Number(l.defaultDebit) || 0), 0)

const searchInput = ref('')
const filterStatus = ref('')
const statusOptions = [
  { value: '', label: 'Todos los estados' },
  { value: 'ACTIVE', label: 'Activas' },
  { value: 'INACTIVE', label: 'Inactivas' },
]
const filtered = computed(() => {
  const q = searchInput.value.trim().toLowerCase()
  return templates.value
    .filter((t) => {
      if (filterStatus.value === 'ACTIVE' && !t.isActive) return false
      if (filterStatus.value === 'INACTIVE' && t.isActive) return false
      return !q || `${t.name} ${t.description ?? ''} ${t.lines.map((l) => l.accountCode).join(' ')}`.toLowerCase().includes(q)
    })
    .sort((a, b) => a.name.localeCompare(b.name))
})

const page = ref(1)
const pageSize = ref(10)
watch([searchInput, filterStatus], () => (page.value = 1))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const pagedRows = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

const stats = computed(() => ({
  total: templates.value.length,
  active: templates.value.filter((t) => t.isActive).length,
  inactive: templates.value.filter((t) => !t.isActive).length,
  withAmounts: templates.value.filter((t) => debitTotal(t) > 0).length,
}))

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Plantilla', help: PLANTILLAS_COLUMN_HELP.name, card: 'title' },
  { key: 'accounts', label: 'Cuentas' },
  { key: 'lines', label: 'Líneas', align: 'center', help: PLANTILLAS_COLUMN_HELP.lines },
  { key: 'amount', label: 'Importe sugerido', align: 'right', help: PLANTILLAS_COLUMN_HELP.amount },
  { key: 'status', label: 'Estado', help: PLANTILLAS_COLUMN_HELP.status },
  { key: 'actions', label: '', align: 'right', card: 'actions' },
]

const formOpen = ref(false)
const editing = ref<ContabilidadJournalTemplateDTO | null>(null)
function openNew() {
  editing.value = null
  formOpen.value = true
}
function openEdit(t: ContabilidadJournalTemplateDTO) {
  editing.value = t
  formOpen.value = true
}

const { mutate: updateTemplate } = useContabilidadUpdateJournalTemplate()
const { mutate: deleteTemplate } = useContabilidadDeleteJournalTemplate()

async function confirmDelete(t: ContabilidadJournalTemplateDTO) {
  const ok = await markapAlert.confirmDanger({
    title: 'Eliminar plantilla',
    text: `Se eliminará «${t.name}». Los asientos ya registrados con ella no cambian.`,
    confirmText: 'Eliminar',
  })
  if (ok) deleteTemplate(t.id)
}

function rowActions(t: ContabilidadJournalTemplateDTO): ActionItem[] {
  return filterActions([
    { label: 'Editar', icon: 'lucide:pencil', onClick: () => openEdit(t) },
    t.isActive
      ? { label: 'Desactivar', icon: 'lucide:eye-off', onClick: () => updateTemplate({ id: t.id, body: { isActive: false } }) }
      : { label: 'Activar', icon: 'lucide:eye', onClick: () => updateTemplate({ id: t.id, body: { isActive: true } }) },
    { label: 'Eliminar', icon: 'lucide:trash-2', danger: true, separator: true, onClick: () => void confirmDelete(t) },
  ])
}

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  const rows = filtered.value.flatMap((t) =>
    t.lines.map((l) => ({
      template: t.name,
      status: t.isActive ? 'Activa' : 'Inactiva',
      line: l.lineNumber,
      account: `${l.accountCode} — ${l.accountName}`,
      debit: Number(l.defaultDebit) || 0,
      credit: Number(l.defaultCredit) || 0,
      costCenter: l.costCenterCode ?? '',
      description: l.description ?? '',
    })),
  )
  void exportToExcel({
    fileName: `plantillas_asiento_${toCalendarDateString()}`,
    sheetName: 'Plantillas',
    columns: [
      { header: 'Plantilla', key: 'template', width: 30 },
      { header: 'Estado', key: 'status', width: 10 },
      { header: 'Línea', key: 'line', width: 8 },
      { header: 'Cuenta', key: 'account', width: 44 },
      { header: 'Debe', key: 'debit', width: 14 },
      { header: 'Haber', key: 'credit', width: 14 },
      { header: 'Centro de costo', key: 'costCenter', width: 16 },
      { header: 'Detalle', key: 'description', width: 30 },
    ],
    rows,
  })
}

const asT = (r: unknown) => r as ContabilidadJournalTemplateDTO
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Plantillas de asiento" :help-items="PLANTILLAS_HELP.page">
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:plus" @click="openNew">Nueva plantilla</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Plantillas" :value="String(stats.total)" :help="PLANTILLAS_KPI_HELP.total" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:layout-template" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Activas" :value="String(stats.active)" :help="PLANTILLAS_KPI_HELP.active" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:circle-check" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Inactivas" :value="String(stats.inactive)" :help="PLANTILLAS_KPI_HELP.inactive" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:eye-off" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Con importes" :value="String(stats.withAmounts)" :help="PLANTILLAS_KPI_HELP.withAmounts" :loading="isLoading">
        <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard v-if="isError" padding="lg" class="block space-y-3 text-center">
      <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudieron cargar las plantillas</p>
      <p class="text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
      <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
    </BaseCard>

    <BaseCard v-else padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pagedRows" :loading="isLoading" row-key="id" empty-text="No hay plantillas con estos filtros.">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="searchInput" placeholder="Buscar por nombre, glosa o cuenta…" />
          </div>
          <div class="w-full shrink-0 sm:w-[190px]">
            <FormSelect v-model="filterStatus" :options="statusOptions" placeholder="Todos los estados" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3">
            <p class="text-sm font-medium text-gray-800 dark:text-white/90">{{ asT(row).name }}</p>
            <p v-if="asT(row).description" class="max-w-xs truncate text-theme-xs text-gray-400">{{ asT(row).description }}</p>
          </td>
          <td class="px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">
            {{ asT(row).lines.slice(0, 4).map((l) => l.accountCode).join(' · ') }}{{ asT(row).lines.length > 4 ? ' …' : '' }}
          </td>
          <td class="px-4 py-3 text-center text-sm">{{ asT(row).lines.length }}</td>
          <td class="px-4 py-3 text-right text-sm tabular-nums">
            <template v-if="debitTotal(asT(row)) > 0">S/ {{ formatAmount(debitTotal(asT(row))) }}</template>
            <span v-else class="text-gray-400">Sin importes</span>
          </td>
          <td class="px-4 py-3">
            <Badge :variant="asT(row).isActive ? 'success' : 'neutral'">{{ asT(row).isActive ? 'Activa' : 'Inactiva' }}</Badge>
          </td>
          <td class="px-4 py-3 text-right"><ActionsDropdown :items="rowActions(asT(row))" /></td>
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

    <ContabilidadPlantillaFormModal
      v-model:open="formOpen"
      :template="editing"
      :account-options="accountOptions"
      :cost-center-options="costCenterOptions"
    />
  </div>
</template>
