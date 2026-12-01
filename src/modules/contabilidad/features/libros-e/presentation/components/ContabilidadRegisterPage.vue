<script setup lang="ts">
import { computed, ref } from 'vue'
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
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { formatPeriodName, toAmount } from '../../../tributos/domain/taxes.rules'
import { matchesSearch } from '../../../tributos/domain/pagination'
import { fmtDate, fmtPen } from '../../../tributos/presentation/format'
import { useClientPagination } from '../../../tributos/presentation/composables/useClientPagination'
import { countLabel, summarizeRegister } from '../../domain/ple.rules'
import type { PleRegisterRow } from '../../domain/ple.types'
import {
  useContabilidadPleMandatoryProfile,
  useContabilidadPurchaseRegister,
  useContabilidadSalesRegister,
} from '../composables/useContabilidadPle'

/**
 * Registro de Ventas o de Compras del periodo: comprobantes, notas de crédito (en negativo) y
 * notas de débito, con el comprobante que modifica cada nota. Mismas filas que el PLE 14.1 / 8.1
 * y el SIRE, por eso el IGV total coincide con la liquidación del periodo.
 */
const props = defineProps<{ kind: 'SALES' | 'PURCHASES' }>()
const isSales = props.kind === 'SALES'

const { activePeriod } = useContabilidadActivePeriod()
const periodId = computed(() => activePeriod.value?.id)
const periodName = computed(() =>
  activePeriod.value ? formatPeriodName(activePeriod.value.year, activePeriod.value.month) : '—',
)
const { data, isLoading } = isSales ? useContabilidadSalesRegister(periodId) : useContabilidadPurchaseRegister(periodId)
const { data: profile } = useContabilidadPleMandatoryProfile()
const rows = computed(() => data.value?.rows ?? [])
const search = ref('')
const filtered = computed(() =>
  rows.value.filter((r) =>
    matchesSearch(search.value, r.fullNumber, r.counterpartyName, r.counterpartyDoc, r.reference?.fullNumber),
  ),
)
const { pageRows, pagination, setPage, setPageSize } = useClientPagination(filtered)
const totals = computed(() => summarizeRegister(rows.value))
const notesCount = computed(() => rows.value.filter((r) => r.kind !== 'INVOICE' && r.status !== 'CANCELLED').length)
const igvWithCredit = computed(() => toAmount(data.value?.totals.igvWithCredit))

const party = isSales ? 'Cliente' : 'Proveedor'
const columns: DataTableColumn[] = [
  { key: 'issueDate', label: 'Emisión', sortable: true, sortAccessor: (r) => (r as PleRegisterRow).issueDate },
  { key: 'doc', label: 'Comprobante', help: 'Tipo (tabla 10 de SUNAT), serie y número. Las notas indican el comprobante que modifican.' },
  { key: 'party', label: party, help: 'Documento de identidad (tabla 2) y razón social o nombre.' },
  { key: 'base', label: 'Base imponible', align: 'right', help: isSales ? 'Valor de venta en soles. Las notas de crédito restan.' : 'Valor de compra en soles. Las notas de crédito restan.' },
  {
    key: 'igv',
    label: 'IGV + IPM',
    align: 'right',
    help: isSales
      ? 'Tributo 1000: IGV (40111) + Impuesto de Promoción Municipal (40112). Las notas de crédito restan.'
      : 'IGV de la compra. Solo da crédito fiscal en facturas y sus notas; en boletas y recibos por honorarios va al costo.',
  },
  ...(isSales ? [] : [{ key: 'credit', label: 'Crédito fiscal', help: 'Indica si el IGV de este comprobante se usa como crédito fiscal.' }]),
  { key: 'total', label: 'Total', align: 'right', sortable: true, sortAccessor: (r) => toAmount((r as PleRegisterRow).totalAmount) },
  { key: 'status', label: 'Estado', help: 'Los anulados se muestran pero no suman en los totales.' },
]

const { exportToExcel, isExporting } = useExcelExport()
function handleExport() {
  const period = `${activePeriod.value?.year}${String(activePeriod.value?.month ?? '').padStart(2, '0')}`
  void exportToExcel({
    fileName: `${isSales ? 'registro_ventas' : 'registro_compras'}_${period}`,
    sheetName: isSales ? 'Registro de ventas' : 'Registro de compras',
    columns: [
      { header: 'Emisión', key: 'issueDate', width: 12 },
      { header: 'Vencimiento', key: 'dueDate', width: 12 },
      { header: 'Tipo', key: 'type', width: 20 },
      { header: 'Código SUNAT', key: 'code', width: 8 },
      { header: 'Comprobante', key: 'number', width: 16 },
      { header: `Tipo doc. ${party.toLowerCase()}`, key: 'docType', width: 10 },
      { header: `N.º doc. ${party.toLowerCase()}`, key: 'ruc', width: 14 },
      { header: party, key: 'name', width: 34 },
      { header: 'Moneda', key: 'currency', width: 8 },
      { header: 'Base imponible', key: 'base', width: 14 },
      { header: 'IGV + IPM', key: 'igv', width: 12 },
      { header: 'IPM', key: 'ipm', width: 12 },
      { header: 'Total', key: 'total', width: 14 },
      ...(isSales ? [] : [{ header: 'Crédito fiscal', key: 'credit', width: 10 }]),
      { header: 'Fecha doc. modificado', key: 'refDate', width: 12 },
      { header: 'Tipo doc. modificado', key: 'refType', width: 8 },
      { header: 'Doc. modificado', key: 'refNumber', width: 16 },
      { header: 'Estado', key: 'status', width: 12 },
    ],
    rows: filtered.value.map((r) => ({
      issueDate: fmtDate(r.issueDate),
      dueDate: r.dueDate ? fmtDate(r.dueDate) : '',
      type: r.documentTypeLabel,
      code: r.sunatDocumentCode,
      number: r.fullNumber,
      docType: r.counterpartyDocType,
      ruc: r.counterpartyDoc,
      name: r.counterpartyName,
      currency: r.currencyCode,
      base: toAmount(r.taxableBase),
      igv: toAmount(r.igvAmount),
      ipm: toAmount(r.ipmAmount),
      total: toAmount(r.totalAmount),
      credit: r.hasIgvCredit ? 'Sí' : 'No',
      refDate: r.reference ? fmtDate(r.reference.issueDate) : '',
      refType: r.reference?.sunatDocumentCode ?? '',
      refNumber: r.reference?.fullNumber ?? '',
      status: r.statusLabel,
    })),
  })
}

const pageHelp = isSales
  ? [
      { term: 'Registro de Ventas e Ingresos', text: 'Comprobantes emitidos en el periodo con sus notas de crédito (restan) y de débito (suman). Base del formato 14.1 del PLE y del RVIE.' },
      { term: 'SIRE', text: 'Si la empresa está obligada al SIRE este registro se lleva como RVIE en SUNAT: use Libros electrónicos › SIRE.' },
    ]
  : [
      { term: 'Registro de Compras', text: 'Comprobantes recibidos en el periodo con sus notas de crédito (restan) y de débito (suman). Base del formato 8.1 del PLE y del RCE.' },
      { term: 'SIRE', text: 'Si la empresa está obligada al SIRE este registro se lleva como RCE en SUNAT: use Libros electrónicos › SIRE.' },
    ]
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="isSales ? 'Registro de ventas' : 'Registro de compras'"
      :subtitle="`${isSales ? 'Comprobantes emitidos' : 'Comprobantes recibidos'} · ${periodName}`"
      :help-items="pageHelp"
    >
      <template #actions>
        <BaseButton variant="outline" class="flex w-full items-center justify-center gap-2 sm:w-auto" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
          <ExcelIcon class="h-5 w-5" />
          Exportar
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!activePeriod" type="warning">Seleccione un periodo contable en la barra de contexto.</BaseAlert>
    <BaseAlert v-if="profile?.sireObligated" type="info">
      La empresa lleva este registro en SIRE ({{ isSales ? 'RVIE' : 'RCE' }}). Esta vista sirve para revisar; el envío se hace en Libros electrónicos › SIRE.
    </BaseAlert>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard
        compact
        title="Comprobantes"
        :value="totals.count.toLocaleString('es-PE')"
        :subtitle="[notesCount ? countLabel(notesCount, 'nota', 'notas') : '', totals.cancelled ? countLabel(totals.cancelled, 'anulado', 'anulados') : ''].filter(Boolean).join(' · ') || undefined"
        :loading="isLoading"
        help="Comprobantes y notas vigentes del periodo; los anulados se cuentan aparte."
      >
        <template #icon><AppIcon icon="lucide:receipt" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Base imponible" :value="fmtPen(totals.taxableBase)" :loading="isLoading" help="Suma de las bases vigentes; las notas de crédito restan.">
        <template #icon><AppIcon icon="lucide:calculator" :size="20" /></template>
      </StatsCard>
      <StatsCard
        compact
        :title="isSales ? 'Débito fiscal neto' : 'IGV + IPM'"
        :value="fmtPen(totals.igv)"
        :subtitle="!isSales && igvWithCredit !== totals.igv ? `Con crédito fiscal: ${fmtPen(igvWithCredit)}` : undefined"
        :loading="isLoading"
        :help="isSales ? 'IGV + IPM del periodo neto de notas de crédito y débito. Coincide con el débito fiscal de la liquidación de IGV.' : 'IGV + IPM de las compras netas de notas. Solo la parte con crédito fiscal entra en la liquidación de IGV.'"
      >
        <template #icon><AppIcon icon="lucide:percent" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Total" :value="fmtPen(totals.total)" :loading="isLoading" help="Importe total con impuestos, neto de notas.">
        <template #icon><AppIcon icon="lucide:wallet" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <DataTable :columns="columns" :data="pageRows" :loading="isLoading" row-key="id" :empty-text="`Sin ${isSales ? 'ventas' : 'compras'} en ${periodName}.`">
        <template #toolbar>
          <div class="min-w-0 flex-1">
            <SearchInput v-model="search" :placeholder="`Buscar comprobante, RUC o ${party.toLowerCase()}…`" />
          </div>
        </template>
        <template #row="{ row }">
          <td class="px-4 py-3 text-sm whitespace-nowrap">{{ fmtDate((row as PleRegisterRow).issueDate) }}</td>
          <td class="px-4 py-3 text-sm">
            <span class="block font-mono">{{ (row as PleRegisterRow).fullNumber }}</span>
            <span class="block text-xs text-gray-400">{{ (row as PleRegisterRow).documentTypeLabel }}</span>
            <span v-if="(row as PleRegisterRow).reference" class="block text-xs text-gray-500 dark:text-gray-400">
              Modifica {{ (row as PleRegisterRow).reference?.documentTypeLabel.toLowerCase() }} {{ (row as PleRegisterRow).reference?.fullNumber }}
              del {{ fmtDate((row as PleRegisterRow).reference?.issueDate) }}
            </span>
          </td>
          <td class="px-4 py-3 text-sm">
            <span class="block">{{ (row as PleRegisterRow).counterpartyName }}</span>
            <span class="block font-mono text-xs text-gray-400">{{ (row as PleRegisterRow).counterpartyDoc }}</span>
          </td>
          <td class="px-4 py-3 text-right font-mono text-sm" :class="toAmount((row as PleRegisterRow).taxableBase) < 0 ? 'text-error-600 dark:text-error-500' : ''">{{ fmtPen((row as PleRegisterRow).taxableBase) }}</td>
          <td class="px-4 py-3 text-right font-mono text-sm" :class="toAmount((row as PleRegisterRow).igvAmount) < 0 ? 'text-error-600 dark:text-error-500' : ''">{{ fmtPen((row as PleRegisterRow).igvAmount) }}</td>
          <td v-if="!isSales" class="px-4 py-3 text-sm">
            <Badge :variant="(row as PleRegisterRow).hasIgvCredit ? 'success' : 'neutral'">{{ (row as PleRegisterRow).hasIgvCredit ? 'Sí' : 'No' }}</Badge>
          </td>
          <td class="px-4 py-3 text-right font-mono text-sm font-semibold" :class="toAmount((row as PleRegisterRow).totalAmount) < 0 ? 'text-error-600 dark:text-error-500' : ''">{{ fmtPen((row as PleRegisterRow).totalAmount) }}</td>
          <td class="px-4 py-3">
            <Badge :variant="(row as PleRegisterRow).status === 'CANCELLED' ? 'error' : 'neutral'">{{ (row as PleRegisterRow).statusLabel }}</Badge>
          </td>
        </template>
      </DataTable>
      <div class="border-t border-gray-200 dark:border-gray-800">
        <BasePagination v-bind="pagination" @update:current-page="setPage" @update:page-size="setPageSize" />
      </div>
    </BaseCard>
  </div>
</template>
