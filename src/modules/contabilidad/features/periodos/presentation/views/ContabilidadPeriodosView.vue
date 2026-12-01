<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatContabilidadDateTime, periodName } from '../../../../presentation/utils/contabilidad-format'
import { useContabilidadCreateYearPeriods, useContabilidadPeriodsList } from '../composables/useContabilidadPeriods'
import type { ContabilidadPeriodDTO } from '../../domain/period.types'
import { PERIOD_HELP } from '../labels'
import { periodStatusLabel } from '../../../cierre/presentation/labels'
import ContabilidadReabrirPeriodoModal from '../../../cierre/presentation/components/ContabilidadReabrirPeriodoModal.vue'

type Row = ContabilidadPeriodDTO

const { canWrite, filterActions } = useApplicationAccess('contabilidad')
const router = useRouter()
const { activePeriod, setActivePeriod, loadPeriods } = useContabilidadActivePeriod()

const year = ref(activePeriod.value?.year ?? new Date().getFullYear())
const { data, isLoading, isError, error, refetch } = useContabilidadPeriodsList(year)
const periods = computed<Row[]>(() => data.value?.periods ?? [])
const statusFilter = ref('')
const rows = computed(() => (statusFilter.value ? periods.value.filter((p) => p.status === statusFilter.value) : periods.value))

const createYear = useContabilidadCreateYearPeriods()
const reopenTarget = ref<Row | null>(null)
const showReopen = computed({
  get: () => Boolean(reopenTarget.value),
  set: (v) => {
    if (!v) reopenTarget.value = null
  },
})

const stats = computed(() => {
  const list = periods.value
  const closed = list.filter((p) => p.status === 'CLOSED')
  const lastClosed = [...closed].sort((a, b) => b.month - a.month)[0]
  return {
    open: list.length - closed.length,
    closed: closed.length,
    lastClosed: lastClosed ? labelOf(lastClosed) : 'Ninguno',
  }
})

const statusOptions = [
  { value: '', label: 'Todos los estados' },
  { value: 'OPEN', label: 'Abiertos' },
  { value: 'CLOSED', label: 'Cerrados' },
]

const columns = [
  { key: 'label', label: 'Periodo', card: 'title' as const },
  { key: 'status', label: 'Estado', help: PERIOD_HELP.status },
  { key: 'closedAt', label: 'Cerrado el' },
  { key: 'reopen', label: 'Última reapertura', help: PERIOD_HELP.reopen },
  { key: 'actions', label: '', align: 'right' as const },
]

function labelOf(p: Row) {
  return p.label || periodName(p.year, p.month)
}

function changeYear(delta: number) {
  year.value += delta
}

async function confirmCreateYear() {
  const ok = await markapAlert.confirm({
    title: `¿Crear los periodos de ${year.value}?`,
    text: 'Se crearán los 12 meses del año (solo los que falten), todos abiertos.',
    confirmText: 'Crear periodos',
  })
  if (ok)
    createYear.mutate(year.value, {
      onSuccess: () => {
        void refetch()
        void loadPeriods()
      },
    })
}

function useAsActive(p: Row) {
  setActivePeriod(p)
  void markapAlert.toast.success(`Periodo activo: ${labelOf(p)}`)
}

function actionsFor(p: Row): ActionItem[] {
  const items: ActionItem[] = []
  if (activePeriod.value?.id !== p.id) items.push({ label: 'Usar como periodo activo', icon: 'lucide:pin', onClick: () => useAsActive(p) })
  items.push({
    label: 'Ver asientos',
    icon: 'lucide:book-open',
    onClick: () => {
      setActivePeriod(p)
      void router.push({ name: 'contabilidad-asientos-libro-diario' })
    },
  })
  if (canWrite.value) {
    if (p.status === 'OPEN')
      items.push({
        label: p.month === 12 ? 'Cerrar mes y ejercicio…' : 'Cerrar periodo…',
        icon: 'lucide:lock',
        separator: true,
        onClick: () => void router.push({ name: 'contabilidad-cierre-mensual', query: { periodId: p.id } }),
      })
    else items.push({ label: 'Reabrir…', icon: 'lucide:lock-open', separator: true, onClick: () => (reopenTarget.value = p) })
  }
  return filterActions(items)
}

function onReopened() {
  void refetch()
  void loadPeriods()
}

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `periodos_${year.value}`,
    sheetName: `Periodos ${year.value}`,
    columns: [
      { header: 'Periodo', key: 'label', width: 20 },
      { header: 'Estado', key: 'status', width: 12 },
      { header: 'Cerrado el', key: 'closedAt', width: 20 },
      { header: 'Reabierto el', key: 'reopenedAt', width: 20 },
      { header: 'Motivo de reapertura', key: 'reason', width: 48 },
    ],
    rows: periods.value.map((p) => ({
      label: labelOf(p),
      status: periodStatusLabel(p.status),
      closedAt: p.closedAt ? formatContabilidadDateTime(p.closedAt) : '',
      reopenedAt: p.reopenedAt ? formatContabilidadDateTime(p.reopenedAt) : '',
      reason: p.reopenReason ?? '',
    })),
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Periodos contables" subtitle="Meses del ejercicio y su estado" :help-items="PERIOD_HELP.page">
      <template #actions>
        <div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <BaseButton variant="outline" :loading="isExporting" :disabled="!periods.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton
            v-if="canWrite"
            variant="primary"
            icon="lucide:calendar-plus"
            :loading="createYear.isPending.value"
            @click="confirmCreateYear"
          >
            Crear año {{ year }}
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Año" :value="String(year)" :help="PERIOD_HELP.year">
        <template #icon><AppIcon icon="lucide:calendar" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Abiertos" :value="String(stats.open)" :loading="isLoading" help="Meses que aceptan asientos.">
        <template #icon><AppIcon icon="lucide:lock-open" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Cerrados" :value="String(stats.closed)" :loading="isLoading" help="Meses bloqueados: no aceptan asientos hasta que se reabran con motivo.">
        <template #icon><AppIcon icon="lucide:lock" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Último cerrado" :value="stats.lastClosed" :loading="isLoading" help="Los cierres van en orden: el siguiente a cerrar es el mes posterior a este.">
        <template #icon><AppIcon icon="lucide:calendar-check" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <DataTable
        v-else
        :columns="columns"
        :data="rows"
        :loading="isLoading"
        row-key="id"
        :empty-text="periods.length ? 'Ningún periodo con este estado.' : `El año ${year} no tiene periodos. Use «Crear año ${year}».`"
      >
        <template #toolbar>
          <div class="flex flex-1 items-center gap-2">
            <IconButton icon="lucide:chevron-left" label="Año anterior" variant="outline" @click="changeYear(-1)" />
            <span class="min-w-[4rem] text-center text-sm font-semibold text-gray-800 dark:text-white/90">{{ year }}</span>
            <IconButton icon="lucide:chevron-right" label="Año siguiente" variant="outline" @click="changeYear(1)" />
          </div>
          <FormSelect v-model="statusFilter" class="w-full sm:w-[180px]" :options="statusOptions" />
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
            {{ labelOf(row as Row) }}
            <Badge v-if="activePeriod?.id === (row as Row).id" variant="primary" class="ml-2">Activo</Badge>
          </td>
          <td class="px-4 py-3">
            <Badge :variant="(row as Row).status === 'OPEN' ? 'success' : 'neutral'">{{ periodStatusLabel((row as Row).status) }}</Badge>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
            {{ (row as Row).closedAt ? formatContabilidadDateTime((row as Row).closedAt) : '—' }}
          </td>
          <td class="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
            <template v-if="(row as Row).reopenedAt">
              {{ formatContabilidadDateTime((row as Row).reopenedAt) }}
              <span v-if="(row as Row).reopenReason" class="block text-theme-xs text-gray-400">{{ (row as Row).reopenReason }}</span>
            </template>
            <span v-else>—</span>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown :items="actionsFor(row as Row)" />
          </td>
        </template>
      </DataTable>
    </BaseCard>

    <BaseAlert v-if="periods.some((p) => p.month === 12 && p.status === 'OPEN')" type="info" title="Cierre de diciembre">
      {{ PERIOD_HELP.annual }}
    </BaseAlert>

    <ContabilidadReabrirPeriodoModal
      v-model:open="showReopen"
      :period="reopenTarget ? { id: reopenTarget.id, label: labelOf(reopenTarget), month: reopenTarget.month } : null"
      @reopened="onReopened"
    />
  </div>
</template>
