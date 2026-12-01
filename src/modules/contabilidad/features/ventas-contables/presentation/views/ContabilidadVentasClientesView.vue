<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import CollapsibleFilters from '@shared/presentation/components/ui/CollapsibleFilters.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatMoney } from '../../../../domain/currency'
import { IDENTITY_DOC_TYPE_LABELS, IDENTITY_DOC_TYPE_SHORT, sumBy } from '../../../../domain/document-rules'
import type { ContabilidadCustomerDTO } from '../../domain/sales.types'
import {
  useContabilidadCreateCustomer,
  useContabilidadCustomers,
  useContabilidadUpdateCustomer,
} from '../composables/useContabilidadSales'
import { useDocumentListPaging } from '../../../../presentation/composables/useDocumentListPaging'
import ContabilidadPartyFormModal, { type PartyFormValue } from '../../../../presentation/components/ContabilidadPartyFormModal.vue'
import { compareCustomers } from '../../domain/sales-rules'
/** Clientes contables: documento (tabla 2), saldo por cobrar o a favor, alta y edición. */

const router = useRouter()
const { canWrite } = useApplicationAccess('contabilidad')

const searchInput = ref('')
const search = useDebouncedRef(searchInput)
const docTypeFilter = ref('')
const stateFilter = ref('ACTIVE')

const params = computed(() => ({ search: search.value.trim() || undefined }))
const { data, isFetching, isError, error, refetch } = useContabilidadCustomers(params)
/** Orden estable entre recargas: por nombre y luego por documento. */
const all = computed(() => [...(data.value?.customers ?? [])].sort(compareCustomers))
const filtered = computed(() =>
  all.value.filter((c) => {
    if (docTypeFilter.value && c.identityDocType !== docTypeFilter.value) return false
    if (stateFilter.value === 'ACTIVE' && !c.isActive) return false
    if (stateFilter.value === 'INACTIVE' && c.isActive) return false
    if (stateFilter.value === 'BALANCE' && !(Number(c.receivableBalance) > 0.004)) return false
    return true
  }),
)
const { pageRows, paginationProps, onPage, onSize } = useDocumentListPaging(filtered, () => [search.value, docTypeFilter.value, stateFilter.value])

const active = computed(() => all.value.filter((c) => c.isActive))
const receivable = computed(() => sumBy(all.value, (c) => Math.max(0, Number(c.receivableBalance))))
const withBalance = computed(() => all.value.filter((c) => Number(c.receivableBalance) > 0.004).length)
const advances = computed(() => sumBy(all.value, (c) => Math.min(0, Number(c.receivableBalance))))

const DOC_FILTER = [{ value: '', label: 'Todos los documentos' }, ...Object.entries(IDENTITY_DOC_TYPE_LABELS).map(([value, label]) => ({ value, label }))]
const STATE_FILTER = [
  { value: '', label: 'Todos' },
  { value: 'ACTIVE', label: 'Activos' },
  { value: 'INACTIVE', label: 'Inactivos' },
  { value: 'BALANCE', label: 'Con saldo por cobrar' },
]
const activeFilterCount = computed(() => (docTypeFilter.value ? 1 : 0) + (stateFilter.value !== 'ACTIVE' ? 1 : 0))

const columns = [
  { key: 'businessName', label: 'Cliente' },
  { key: 'documentNumber', label: 'Documento', help: 'Tipo y número de documento de identidad (tabla 2 de SUNAT).' },
  { key: 'contact', label: 'Contacto' },
  { key: 'invoiceCount', label: 'Comprobantes', align: 'right' as const },
  {
    key: 'receivableBalance',
    label: 'Saldo',
    align: 'right' as const,
    help: 'Por cobrar en soles. Negativo = saldo a favor del cliente (anticipos o pagos en exceso).',
  },
  { key: 'actions', label: '', align: 'right' as const },
]

const formOpen = ref(false)
const editing = ref<PartyFormValue | null>(null)
const createCustomer = useContabilidadCreateCustomer()
const updateCustomer = useContabilidadUpdateCustomer()
function openNew() {
  editing.value = null
  formOpen.value = true
}
function openEdit(c: ContabilidadCustomerDTO) {
  editing.value = {
    id: c.id,
    identityDocType: c.identityDocType,
    documentNumber: c.documentNumber ?? c.ruc,
    businessName: c.businessName,
    tradeName: c.tradeName,
    address: c.address,
    email: c.email,
    phone: c.phone,
    isActive: c.isActive,
  }
  formOpen.value = true
}
async function onSubmit(v: PartyFormValue) {
  try {
    if (v.id) {
      await updateCustomer.mutateAsync({
        id: v.id,
        body: { businessName: v.businessName, tradeName: v.tradeName, address: v.address, email: v.email, phone: v.phone, isActive: v.isActive },
      })
    } else {
      await createCustomer.mutateAsync({
        identityDocType: v.identityDocType,
        documentNumber: v.documentNumber,
        businessName: v.businessName,
        tradeName: v.tradeName,
        address: v.address,
        email: v.email,
        phone: v.phone,
      })
    }
    formOpen.value = false
  } catch {
    void 0
  }
}
async function toggleActive(c: ContabilidadCustomerDTO) {
  try {
    await updateCustomer.mutateAsync({ id: c.id, body: { isActive: !c.isActive } })
  } catch {
    void 0
  }
}

function actions(c: ContabilidadCustomerDTO): ActionItem[] {
  const items: ActionItem[] = [
    {
      label: 'Ver comprobantes',
      icon: 'lucide:file-text',
      onClick: () =>
        void router.push({
          name: c.identityDocType === '6' ? 'contabilidad-ventas-facturas' : 'contabilidad-ventas-boletas',
          query: { customerId: c.id },
        }),
    },
  ]
  if (canWrite.value) {
    items.push(
      { label: 'Editar', icon: 'lucide:pencil', separator: true, onClick: () => openEdit(c) },
      { label: c.isActive ? 'Desactivar' : 'Activar', icon: c.isActive ? 'lucide:user-x' : 'lucide:user-check', onClick: () => void toggleActive(c) },
    )
  }
  return items
}
const asRow = (r: unknown) => r as ContabilidadCustomerDTO

const { isExporting, exportToExcel } = useExcelExport()
function handleExport() {
  void exportToExcel({
    fileName: 'contabilidad_clientes',
    sheetName: 'Clientes',
    columns: [
      { header: 'Tipo doc.', key: 'type', width: 12 },
      { header: 'Número', key: 'number', width: 14 },
      { header: 'Razón social', key: 'name', width: 36 },
      { header: 'Nombre comercial', key: 'trade', width: 24 },
      { header: 'Dirección', key: 'address', width: 34 },
      { header: 'Correo', key: 'email', width: 24 },
      { header: 'Teléfono', key: 'phone', width: 14 },
      { header: 'Comprobantes', key: 'count', width: 12 },
      { header: 'Saldo (S/)', key: 'balance', width: 14 },
      { header: 'Estado', key: 'state', width: 10 },
    ],
    rows: filtered.value.map((c) => ({
      type: IDENTITY_DOC_TYPE_LABELS[c.identityDocType] ?? c.identityDocType,
      number: c.documentNumber ?? c.ruc,
      name: c.businessName,
      trade: c.tradeName ?? '',
      address: c.address ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      count: c.invoiceCount,
      balance: Number(c.receivableBalance),
      state: c.isActive ? 'Activo' : 'Inactivo',
    })),
  })
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Clientes"
      subtitle="Clientes de los comprobantes de venta y su saldo por cobrar."
      help="Las facturas requieren clientes con RUC válido (se verifica el dígito verificador). Para boletas se aceptan DNI, carné de extranjería, pasaporte u otros."
    >
      <template #actions>
        <div class="flex w-full flex-wrap gap-2 sm:w-auto">
          <BaseButton variant="outline" class="flex-1 justify-center sm:flex-none" :loading="isExporting" :disabled="!filtered.length" @click="handleExport">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:user-plus" class="flex-1 justify-center sm:flex-none" @click="openNew">Nuevo cliente</BaseButton>
        </div>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <StatsCard compact title="Activos" :value="String(active.length)" :subtitle="`${all.length} registrados`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:users" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Por cobrar" help="Suma de los saldos pendientes de todos los clientes, en soles." :value="formatMoney(receivable, 'PEN')" :subtitle="`${withBalance} con saldo`" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:hourglass" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Saldos a favor" help="Anticipos o cobros en exceso: lo que la empresa debe a sus clientes." :value="formatMoney(Math.abs(advances), 'PEN')" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:undo-2" :size="20" /></template>
      </StatsCard>
      <StatsCard compact title="Con RUC" help="Clientes a los que se puede emitir factura." :value="String(all.filter((c) => c.identityDocType === '6').length)" :loading="isFetching && !data">
        <template #icon><AppIcon icon="lucide:building-2" :size="20" /></template>
      </StatsCard>
    </div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="pageRows" :loading="isFetching && !data" empty-text="No hay clientes con estos filtros." row-key="id">
          <template #toolbar>
            <div class="min-w-0 flex-1">
              <SearchInput v-model="searchInput" placeholder="Buscar por nombre o número de documento…" />
            </div>
            <CollapsibleFilters :active-count="activeFilterCount" storage-key="markap.contabilidad.clientes.filtros" @clear="docTypeFilter = ''; stateFilter = 'ACTIVE'">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormSelect :model-value="docTypeFilter" label="Documento" :options="DOC_FILTER" @update:model-value="docTypeFilter = ($event as string | null) ?? ''" />
                <FormSelect :model-value="stateFilter" label="Estado" :options="STATE_FILTER" @update:model-value="stateFilter = ($event as string | null) ?? ''" />
              </div>
            </CollapsibleFilters>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3 text-sm">
              <div class="font-medium text-gray-800 dark:text-white/90">{{ asRow(row).businessName }}</div>
              <div v-if="asRow(row).tradeName" class="text-xs text-gray-500">{{ asRow(row).tradeName }}</div>
              <Badge v-if="!asRow(row).isActive" variant="neutral" class="mt-1">Inactivo</Badge>
            </td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">
              <span class="text-xs text-gray-500">{{ IDENTITY_DOC_TYPE_SHORT[asRow(row).identityDocType] ?? 'Doc.' }}</span>
              <span class="ml-1 font-mono">{{ asRow(row).documentNumber ?? asRow(row).ruc }}</span>
            </td>
            <td class="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
              <div>{{ asRow(row).email ?? '' }}</div>
              <div>{{ asRow(row).phone ?? '' }}</div>
            </td>
            <td class="px-4 py-3 text-right text-sm tabular-nums">{{ asRow(row).invoiceCount }}</td>
            <td class="whitespace-nowrap px-4 py-3 text-right text-sm font-medium tabular-nums" :class="Number(asRow(row).receivableBalance) < 0 ? 'text-blue-light-600' : ''">
              {{ formatMoney(asRow(row).receivableBalance, 'PEN') }}
            </td>
            <td class="px-4 py-3 text-right"><ActionsDropdown :items="actions(asRow(row))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" @update:current-page="onPage" @update:page-size="onSize" />
        </div>
      </template>
    </BaseCard>

    <ContabilidadPartyFormModal
      v-model:open="formOpen"
      kind="customer"
      :initial="editing"
      :saving="createCustomer.isPending.value || updateCustomer.isPending.value"
      @submit="onSubmit"
    />
  </div>
</template>
