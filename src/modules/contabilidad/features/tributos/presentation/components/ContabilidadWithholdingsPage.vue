<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable, { type DataTableColumn } from '@shared/presentation/components/ui/DataTable.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { matchesSearch } from '../../domain/pagination'
import {
  formatPeriodName,
  isCancelledStatus,
  summarizeWithholdings,
  type WithholdingRow,
} from '../../domain/taxes.rules'
import type { WithholdingDirection, WithholdingKind } from '../../domain/taxes.types'
import {
  DIRECTION_LABELS,
  PERCEPTION_TYPE_LABELS,
  RETENTION_TYPE_LABELS,
  WITHHOLDING_KIND_META,
  withholdingStatusLabel,
  withholdingStatusVariant,
} from '../labels'
import { fmtDate, fmtPen, fmtPercent } from '../format'
import { useContabilidadTaxDashboard } from '../composables/useContabilidadTaxes'
import { useWithholdingRows } from '../composables/useWithholdingRows'
import { useClientPagination } from '../composables/useClientPagination'
import ContabilidadWithholdingFormModal from './ContabilidadWithholdingFormModal.vue'
import ContabilidadWithholdingCancelModal from './ContabilidadWithholdingCancelModal.vue'
import ContabilidadDetraccionPayModal from './ContabilidadDetraccionPayModal.vue'

/**
 * Listado común de detracciones, retenciones y percepciones (misma estructura en las tres
 * pantallas): KPIs, búsqueda, filtro por dirección, acciones por fila y paginación.
 */
const props = defineProps<{ kind: WithholdingKind }>()

const router = useRouter()
const { canWrite, filterActions } = useApplicationAccess('contabilidad')
const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodOpen = computed(() => activePeriod.value?.status === 'OPEN')
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
const meta = computed(() => WITHHOLDING_KIND_META[props.kind])

const search = ref('')
const directionFilter = ref('')
const statusFilter = ref('')
// Retenciones y percepciones: status=ALL para ver también las anuladas (el backend lista solo vigentes por defecto).
const listParams = computed(() => ({
  periodId: periodId.value,
  status: props.kind === 'DETRACCION' ? undefined : 'ALL',
}))

// El tipo no cambia durante la vida de la pantalla: se consulta solo su endpoint.
const { rows: allRows, isLoading, statusLabels: apiStatusLabels } = useWithholdingRows(props.kind, listParams)
const { data: dashboard } = useContabilidadTaxDashboard(periodId)

const filteredRows = computed(() =>
  allRows.value.filter(
    (r) =>
      (!directionFilter.value || r.direction === directionFilter.value) &&
      (!statusFilter.value || r.status === statusFilter.value) &&
      matchesSearch(search.value, r.counterpartyName, r.counterpartyRuc, r.invoiceFullNumber, r.reference),
  ),
)
const { pageRows, pagination, setPage, setPageSize } = useClientPagination(filteredRows)
const totals = computed(() => summarizeWithholdings(allRows.value))

const isAgent = computed(() => {
  const d = dashboard.value
  if (!d) return true
  if (props.kind === 'DETRACCION') return true
  return props.kind === 'RETENCION' ? d.isRetentionAgent : d.isPerceptionAgent
})
const defaultDirection = computed<WithholdingDirection>(() => (isAgent.value ? 'PRACTICED' : 'SUFFERED'))

const directionFilterOptions = [
  { value: '', label: 'Todas las direcciones' },
  { value: 'PRACTICED', label: 'Practicadas' },
  { value: 'SUFFERED', label: 'Sufridas' },
]
const statusFilterOptions =
  props.kind === 'DETRACCION'
    ? [
        { value: '', label: 'Todos los estados' },
        { value: 'PENDING', label: 'Pendientes de depósito' },
        { value: 'PAID', label: 'Depositadas' },
        { value: 'CANCELLED', label: 'Anuladas' },
      ]
    : [
        { value: '', label: 'Todos los estados' },
        { value: 'ACTIVE', label: 'Vigentes' },
        { value: 'CANCELLED', label: 'Anuladas' },
      ]

function typeLabel(row: WithholdingRow) {
  if (row.kind === 'DETRACCION') return row.typeDescription ?? 'Detracción SPOT'
  if (row.kind === 'RETENCION') return RETENTION_TYPE_LABELS[row.typeCode] ?? 'Retención'
  return PERCEPTION_TYPE_LABELS[row.typeCode] ?? 'Percepción IGV'
}

const columns = computed<DataTableColumn[]>(() => [
  { key: 'date', label: 'Fecha', sortable: true, sortAccessor: (r) => (r as WithholdingRow).date },
  {
    key: 'invoice',
    label: 'Comprobante',
    help: 'Comprobante de venta o compra al que se vincula; su saldo se actualiza con este registro.',
  },
  { key: 'counterparty', label: 'Contraparte', help: 'Cliente o proveedor del comprobante vinculado.' },
  { key: 'direction', label: 'Dirección', help: meta.value.directionHelp },
  {
    key: 'type',
    label: props.kind === 'DETRACCION' ? 'Bien o servicio' : 'Tipo',
    help: props.kind === 'DETRACCION' ? 'Código y descripción de la tabla SPOT con la tasa aplicada.' : undefined,
  },
  { key: 'rate', label: 'Tasa', align: 'right', help: 'Porcentaje aplicado sobre la base.' },
  {
    key: 'amount',
    label: 'Importe',
    align: 'right',
    sortable: true,
    sortAccessor: (r) => (r as WithholdingRow).amount,
    help: 'Base × tasa. Las anuladas no suman en los indicadores.',
  },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: '', align: 'right' },
])

const formOpen = ref(false)
const cancelOpen = ref(false)
const payOpen = ref(false)
const selected = ref<WithholdingRow | null>(null)

const defaultDate = computed(() => {
  const p = activePeriod.value
  if (!p) return ''
  const today = new Date()
  const sameMonth = today.getFullYear() === p.year && today.getMonth() + 1 === p.month
  const day = sameMonth ? today.getDate() : 1
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
})

function goJournal(row: WithholdingRow) {
  if (row.journalEntryId) void router.push({ name: 'contabilidad-asiento-detalle', params: { id: row.journalEntryId } })
}

function rowActions(row: WithholdingRow): ActionItem[] {
  const items: ActionItem[] = []
  if (row.journalEntryId) items.push({ label: 'Ver asiento', icon: 'lucide:book-open', onClick: () => goJournal(row) })
  if (row.kind === 'DETRACCION' && row.direction === 'PRACTICED' && row.status === 'PENDING')
    items.push({
      label: 'Registrar depósito',
      icon: 'lucide:landmark',
      onClick: () => {
        selected.value = row
        payOpen.value = true
      },
    })
  if (!isCancelledStatus(row.status) && periodOpen.value)
    items.push({
      label: 'Anular',
      icon: 'lucide:ban',
      danger: true,
      separator: items.length > 0,
      onClick: () => {
        selected.value = row
        cancelOpen.value = true
      },
    })
  return filterActions(items)
}

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: `${meta.value.title.toLowerCase()}_${activePeriod.value?.year ?? ''}-${String(activePeriod.value?.month ?? '').padStart(2, '0')}`,
    sheetName: meta.value.title,
    columns: [
      { header: 'Fecha', key: 'date', width: 12 },
      { header: 'Comprobante', key: 'invoice', width: 16 },
      { header: 'RUC', key: 'ruc', width: 14 },
      { header: 'Contraparte', key: 'name', width: 32 },
      { header: 'Dirección', key: 'direction', width: 12 },
      { header: 'Tipo', key: 'type', width: 32 },
      { header: 'Constancia / documento', key: 'reference', width: 18 },
      { header: 'Base', key: 'base', width: 14 },
      { header: 'Tasa %', key: 'rate', width: 8 },
      { header: 'Importe', key: 'amount', width: 14 },
      { header: 'Estado', key: 'status', width: 18 },
    ],
    rows: filteredRows.value.map((r) => ({
      date: fmtDate(r.date),
      invoice: r.invoiceFullNumber ?? '',
      ruc: r.counterpartyRuc,
      name: r.counterpartyName,
      direction: DIRECTION_LABELS[r.direction],
      type: typeLabel(r),
      reference: r.reference ?? '',
      base: r.base,
      rate: r.ratePercent,
      amount: r.amount,
      status: withholdingStatusLabel(r.kind, r.status, apiStatusLabels.value),
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader :title="meta.title" :subtitle="`${meta.subtitle} · ${periodName}`" :help-items="meta.helpItems">
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton
            variant="outline"
            class="flex flex-1 items-center justify-center gap-2 sm:flex-none"
            :loading="isExporting"
            :disabled="!filteredRows.length"
            @click="handleExport"
          >
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton
            v-if="canWrite"
            variant="primary"
            class="flex flex-1 items-center justify-center gap-2 sm:flex-none"
            :disabled="!activePeriod || !periodOpen"
            @click="formOpen = true"
          >
            <AppIcon icon="lucide:plus" :size="18" />
            {{ meta.newLabel }}
          </BaseButton>
        </div>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>
    <BaseAlert v-else-if="!periodOpen" type="info">
      El periodo {{ periodName }} no está abierto: puede consultar, pero no registrar ni anular.
    </BaseAlert>
    <BaseAlert v-if="activePeriod && !isAgent" type="info" title="La empresa no es agente designado">
      Según la configuración, la empresa no practica {{ meta.title.toLowerCase() }}: registre solo las
      {{ kind === 'RETENCION' ? 'retenciones' : 'percepciones' }} sufridas (las que le hicieron sus
      {{ kind === 'RETENCION' ? 'clientes' : 'proveedores' }}).
    </BaseAlert>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard
        compact
        title="Practicadas"
        :value="fmtPen(totals.practicedTotal)"
        :loading="isLoading"
        :help="kind === 'DETRACCION' ? 'Detracciones de compras que la empresa debe depositar al proveedor.' : `Importe que la empresa ${kind === 'RETENCION' ? 'retuvo' : 'percibió'} como agente; se declara aparte (${kind === 'RETENCION' ? 'PDT 626' : 'PDT 697'}).`"
      >
        <template #icon><AppIcon icon="lucide:arrow-up-right" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Sufridas"
        :value="fmtPen(totals.sufferedTotal)"
        :loading="isLoading"
        :help="kind === 'DETRACCION' ? 'Detracciones que los clientes depositaron en la cuenta BN de la empresa.' : 'Lo que le retuvieron o percibieron a la empresa: se descuenta del IGV por pagar (con arrastre).'"
      >
        <template #icon><AppIcon icon="lucide:arrow-down-left" :size="20" /></template>
      </StatsCard>
      <StatsCard
        v-if="kind === 'DETRACCION'"
        compact
        title="Por depositar"
        :value="fmtPen(totals.pendingTotal)"
        :subtitle="`${totals.pendingCount} pendientes`"
        :loading="isLoading"
        help="Detracciones practicadas aún sin constancia de depósito en el Banco de la Nación."
      >
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </StatsCard>
      <StatsCard
        v-else
        compact
        title="Agente designado"
        :value="isAgent ? 'Sí' : 'No'"
        :loading="!dashboard"
        help="Según Configuración. Solo los agentes designados por SUNAT practican retenciones o percepciones."
      >
        <template #icon><AppIcon icon="lucide:badge-check" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        title="Registros"
        :value="Number(totals.count).toLocaleString('es-PE')"
        :subtitle="periodName"
        :loading="isLoading"
        help="Cantidad de registros vigentes del periodo (sin anuladas)."
      >
        <template #icon><AppIcon :icon="meta.icon" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable
        :columns="columns"
        :data="pageRows"
        :loading="isLoading"
        row-key="id"
        :empty-text="`Sin ${meta.title.toLowerCase()} en ${periodName}.`"
      >
        <template #toolbar>
          <div class="flex w-full flex-col gap-2 sm:flex-row">
            <div class="min-w-0 flex-1">
              <SearchInput v-model="search" placeholder="Buscar comprobante, RUC o razón social…" />
            </div>
            <div class="w-full min-w-0 sm:w-48">
              <FormSelect v-model="directionFilter" :options="directionFilterOptions" size="sm" />
            </div>
            <div v-if="kind === 'DETRACCION'" class="w-full min-w-0 sm:w-52">
              <FormSelect v-model="statusFilter" :options="statusFilterOptions" size="sm" />
            </div>
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ fmtDate((row as WithholdingRow).date) }}</td>
          <td class="px-4 py-3 font-mono text-sm">
            {{ (row as WithholdingRow).invoiceFullNumber ?? '—' }}
            <span v-if="(row as WithholdingRow).kind === 'DETRACCION' && (row as WithholdingRow).reference" class="block text-xs text-gray-400">
              Constancia {{ (row as WithholdingRow).reference }}
            </span>
          </td>
          <td class="px-4 py-3 text-sm">
            <span class="block">{{ (row as WithholdingRow).counterpartyName }}</span>
            <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as WithholdingRow).counterpartyRuc }}</span>
          </td>
          <td class="px-4 py-3">
            <Badge :variant="(row as WithholdingRow).direction === 'PRACTICED' ? 'primary' : 'info'">
              {{ DIRECTION_LABELS[(row as WithholdingRow).direction] }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-sm">{{ typeLabel(row as WithholdingRow) }}</td>
          <td class="px-4 py-3 text-right font-mono text-sm">{{ fmtPercent((row as WithholdingRow).ratePercent) }}</td>
          <td
            class="px-4 py-3 text-right font-mono text-sm font-semibold"
            :class="isCancelledStatus((row as WithholdingRow).status) ? 'text-gray-400 line-through' : ''"
          >
            {{ fmtPen((row as WithholdingRow).amount) }}
          </td>
          <td class="px-4 py-3">
            <Badge :variant="withholdingStatusVariant((row as WithholdingRow).status)">
              {{ withholdingStatusLabel(kind, (row as WithholdingRow).status, apiStatusLabels) }}
            </Badge>
          </td>
          <td class="px-4 py-3 text-right">
            <ActionsDropdown v-if="rowActions(row as WithholdingRow).length" :items="rowActions(row as WithholdingRow)" />
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination v-bind="pagination" @update:current-page="setPage" @update:page-size="setPageSize" />
      </div>
    </BaseCard>

    <ContabilidadWithholdingFormModal
      v-if="activePeriod"
      v-model:open="formOpen"
      :kind="kind"
      :period-id="activePeriod.id"
      :default-date="defaultDate"
      :default-direction="defaultDirection"
    />
    <ContabilidadWithholdingCancelModal v-model:open="cancelOpen" :row="selected" />
    <ContabilidadDetraccionPayModal v-if="kind === 'DETRACCION'" v-model:open="payOpen" :row="selected" :default-date="defaultDate" />
  </div>
</template>
