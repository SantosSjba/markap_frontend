<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { computed, ref, watch } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BasePagination from '@shared/presentation/components/ui/BasePagination.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import ActionsDropdown from '@shared/presentation/components/ui/ActionsDropdown.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import SearchInput from '@shared/presentation/components/forms/SearchInput.vue'
import { useDebouncedRef } from '@shared/presentation/composables/useDebouncedRef'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useOpenStoredFile } from '@shared/presentation/composables/useOpenStoredFile'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { formatShortDate, toCalendarDateString } from '@shared/utils/formatters'
import { fetchAllPages } from '@shared/utils/fetchAllPages'
import { useExcelExport } from '@shared/presentation/composables/useExcelExport'
import { useService } from '@shared/presentation/di/services'
import { produccionDocumentsRepositoryKey } from '../../application/ports/documents.port'
import { formatProduccionDate } from '../../../../presentation/utils/produccion-dates'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import {
  ENTITY_KIND_LABELS,
  useProduccionEntityOptions,
  type ProduccionEntityKind,
} from '../../../../presentation/composables/useProduccionEntityOptions'
import type {
  ListProduccionDocumentsParams,
  ProduccionDocumentFixedLink,
  ProduccionDocumentRow,
} from '../../domain/document.types'
import {
  useProduccionDocumentMutations,
  useProduccionDocumentsList,
  useProduccionDocumentTypeOptions,
} from '../composables/useProduccionDocuments'
import ProduccionDocumentUploadModal from './ProduccionDocumentUploadModal.vue'
/**
 * ProduccionDocumentsTable — documentos de Producción con búsqueda, filtro por tipo, subida,
 * abrir, editar y eliminar. Con `fixed` (p. ej. `{ orderId }`) se usa dentro de una ficha: la
 * lista y las subidas quedan acotadas a ese vínculo. Sin `fixed` (vista /documentos) añade las
 * pestañas por tipo y el filtro por elemento vinculado.
 */

const props = defineProps<{ fixed?: ProduccionDocumentFixedLink }>()
const docTypeFilter = defineModel<string>('type', { default: '' })

const router = useRouter()
const { canWrite, canAdmin, filterActions } = useApplicationAccess('produccion')
const { options: typeOptions, labelOf } = useProduccionDocumentTypeOptions()

// ── Filtros ──
const searchInput = ref('')
const debouncedSearch = useDebouncedRef(searchInput)
const page = ref(1)
const pageSize = ref(10)
const filterKind = ref<ProduccionEntityKind | ''>('')
const filterEntity = ref('')
const isFixed = computed(() => !!props.fixed && Object.values(props.fixed).some(Boolean))
/** Vínculo fijo pedido pero aún sin id: no se lista ni se sube nada sin acotar. */
const fixedPending = computed(() => props.fixed !== undefined && !isFixed.value)
watch([debouncedSearch, docTypeFilter, filterKind, filterEntity], () => (page.value = 1))
watch(filterKind, () => (filterEntity.value = ''))

const { options: entityItems, isLoading: entityLoading } = useProduccionEntityOptions(filterKind)
const kindFilterOptions = [
  { value: '', label: 'Todos los vínculos' },
  ...(['order', 'workOrder', 'quotation', 'furniture', 'supplier', 'client'] as const).map((k) => ({ value: k, label: ENTITY_KIND_LABELS[k] })),
]
const typeFilterOptions = computed(() => [{ value: '', label: 'Todos los tipos' }, ...typeOptions.value])
const typeTabs = computed(() => [
  { id: '', label: 'Todos', icon: 'lucide:files' },
  ...typeOptions.value.map((t) => ({ id: t.value, label: t.label, icon: 'lucide:file-text' })),
])

const FILTER_FIELD: Record<ProduccionEntityKind, keyof ProduccionDocumentFixedLink> = {
  order: 'orderId',
  workOrder: 'workOrderId',
  quotation: 'quotationId',
  furniture: 'furnitureId',
  supplier: 'supplierId',
  client: 'clientId',
}
const params = computed<ListProduccionDocumentsParams>(() => ({
  page: page.value,
  limit: pageSize.value,
  docType: docTypeFilter.value || undefined,
  search: debouncedSearch.value.trim() || undefined,
  ...(isFixed.value
    ? props.fixed
    : filterKind.value && filterEntity.value
      ? { [FILTER_FIELD[filterKind.value]]: filterEntity.value }
      : {}),
}))
const { data: result, isLoading, isFetching, isError, error, refetch } = useProduccionDocumentsList(params, computed(() => !fixedPending.value))
const rows = computed(() => result.value?.data ?? [])
const total = computed(() => result.value?.total ?? 0)
const paginationProps = computed(() => {
  const totalPages = Math.max(1, Math.ceil(total.value / pageSize.value))
  return { currentPage: page.value, totalPages, totalItems: total.value, pageSize: pageSize.value, hasPrevPage: page.value > 1, hasNextPage: page.value < totalPages }
})

const columns = computed(() => [
  { key: 'doc', label: 'Documento', align: 'left' as const },
  { key: 'type', label: 'Tipo', align: 'left' as const },
  { key: 'link', label: 'Vinculado a', align: 'left' as const },
  { key: 'date', label: 'Fecha', align: 'left' as const },
  { key: 'actions', label: '', align: 'right' as const },
])
const asDoc = (r: unknown) => r as ProduccionDocumentRow

/** Ficha del elemento al que está vinculado el documento. */
function linkRoute(d: ProduccionDocumentRow): RouteLocationRaw | null {
  if (d.orderId) return { name: 'produccion-ventas-pedido-detalle', params: { id: d.orderId }, query: { tab: 'documentos' } }
  if (d.workOrderId) return { name: 'produccion-ot-detalle', params: { id: d.workOrderId }, query: { tab: 'documentos' } }
  if (d.quotationId) return { name: 'produccion-ventas-cotizacion-detalle', params: { id: d.quotationId }, query: { tab: 'documentos' } }
  if (d.furnitureId) return { name: 'produccion-catalogo-detalle', params: { id: d.furnitureId }, query: { tab: 'documentos' } }
  if (d.supplierId) return { name: 'produccion-compras-proveedor-detalle', params: { id: d.supplierId }, query: { tab: 'documentos' } }
  return null
}

// ── Acciones ──
const { openStoredFile, hasStoredFile } = useOpenStoredFile(PRODUCCION_APP_SLUG)
const refOf = (d: ProduccionDocumentRow) => ({ archivoId: d.archivoId, url: d.downloadUrl ?? d.fileUrl, filePath: d.fileUrl })
const open = (d: ProduccionDocumentRow) => openStoredFile(refOf(d))
const uploadOpen = ref(false)

const editing = ref<ProduccionDocumentRow | null>(null)
const editOpen = computed({ get: () => editing.value !== null, set: (v) => { if (!v) editing.value = null } })
const editDraft = ref({ title: '', docType: '', notes: '' })
const { update, remove: removeMut } = useProduccionDocumentMutations()
function startEdit(d: ProduccionDocumentRow) {
  editing.value = d
  editDraft.value = { title: d.title, docType: d.docType, notes: d.notes ?? '' }
}
async function saveEdit() {
  if (!editing.value || !editDraft.value.title.trim()) return
  try {
    await update.mutateAsync({
      id: editing.value.id,
      payload: { title: editDraft.value.title.trim(), docType: editDraft.value.docType, notes: editDraft.value.notes.trim() || null },
    })
    editing.value = null
  } catch {
    void 0
  }
}
const editTypeOptions = computed(() =>
  typeOptions.value.some((t) => t.value === editDraft.value.docType)
    ? typeOptions.value
    : [...typeOptions.value, { value: editDraft.value.docType, label: labelOf(editDraft.value.docType) }],
)

async function remove(d: ProduccionDocumentRow) {
  const ok = await markapAlert.confirmDanger({ title: 'Eliminar documento', text: `«${d.title}» se eliminará.`, confirmText: 'Eliminar' })
  if (ok) await removeMut.mutateAsync(d.id).catch(() => undefined)
}
const actionsFor = (d: ProduccionDocumentRow) => {
  const items: { label: string; icon: string; onClick: () => void }[] = []
  if (hasStoredFile(refOf(d))) items.push({ label: 'Abrir', icon: 'lucide:external-link', onClick: () => void open(d) })
  const route = linkRoute(d)
  if (route && !isFixed.value) items.push({ label: 'Ir al elemento vinculado', icon: 'lucide:link', onClick: () => void router.push(route) })
  if (canWrite.value) items.push({ label: 'Editar', icon: 'lucide:pencil', onClick: () => startEdit(d) })
  if (canAdmin.value) items.push({ label: 'Eliminar', icon: 'lucide:trash-2', onClick: () => void remove(d) })
  return items
}

const emptyText = computed(() => (docTypeFilter.value ? `Sin documentos de tipo ${labelOf(docTypeFilter.value).toLowerCase()}.` : 'Aún no hay documentos.'))

// ── Exportar (todas las páginas con los filtros actuales) ──
const documentsRepo = useService(produccionDocumentsRepositoryKey)
const { isExporting, exportToExcel } = useExcelExport()
async function exportExcel() {
  const all = await fetchAllPages((p, l) => documentsRepo.list({ ...params.value, page: p, limit: l }))
  await exportToExcel({
    fileName: `produccion_documentos_${toCalendarDateString()}`,
    sheetName: 'Documentos',
    columns: [
      { header: 'Título', key: 'title', width: 36 },
      { header: 'Tipo', key: 'docType', width: 18 },
      { header: 'Vinculado a', key: 'link', width: 32 },
      { header: 'Notas', key: 'notes', width: 36 },
      { header: 'Fecha', key: 'date', width: 14 },
    ],
    rows: all.map((d) => ({
      title: d.title,
      docType: labelOf(d.docType),
      link: d.linkLabel ?? '',
      notes: d.notes ?? '',
      date: formatProduccionDate(d.createdAt),
    })),
  })
}

defineExpose({ openUpload: () => (uploadOpen.value = true), exportExcel, isExporting })
</script>

<template>
  <LoadingState v-if="fixedPending" class="py-10" />
  <div v-else class="space-y-4">
    <div v-if="!isFixed" class="min-w-0 overflow-x-auto"><BaseTabs v-model="docTypeFilter" :tabs="typeTabs" variant="segmented" /></div>

    <BaseCard padding="none" class="block overflow-hidden">
      <div v-if="isError" class="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p class="text-sm font-medium text-error-500">{{ getApiErrorMessage(error) }}</p>
        <BaseButton variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </div>
      <template v-else>
        <DataTable :columns="columns" :data="rows" row-key="id" :loading="isLoading || isFetching" :empty-text="emptyText">
          <template #toolbar>
            <div class="min-w-0 flex-1"><SearchInput v-model="searchInput" placeholder="Buscar por título o vínculo..." /></div>
            <div v-if="isFixed" class="w-full min-w-0 sm:w-[200px]"><FormSelect v-model="docTypeFilter" :options="typeFilterOptions" /></div>
            <template v-else>
              <div class="w-full min-w-0 sm:w-[190px]"><FormSelect v-model="filterKind" :options="kindFilterOptions" /></div>
              <div v-if="filterKind" class="w-full min-w-0 sm:w-[260px]">
                <FormCombobox v-model="filterEntity" :options="entityItems" :loading="entityLoading" placeholder="Todos" />
              </div>
            </template>
            <BaseButton v-if="isFixed && canWrite" variant="primary" size="sm" icon="lucide:upload" @click="uploadOpen = true">Subir documento</BaseButton>
          </template>
          <template #row="{ row }">
            <td class="px-4 py-3">
              <button type="button" class="flex items-center gap-3 text-left" @click="open(asDoc(row))">
                <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <AppIcon icon="lucide:file-text" :size="18" />
                </span>
                <span class="min-w-0">
                  <span class="block font-medium text-gray-800 hover:text-brand-500 dark:text-white/90">{{ asDoc(row).title }}</span>
                  <span v-if="asDoc(row).notes" class="block max-w-xs truncate text-xs text-gray-400">{{ asDoc(row).notes }}</span>
                </span>
              </button>
            </td>
            <td class="px-4 py-3"><Badge variant="neutral">{{ labelOf(asDoc(row).docType) }}</Badge></td>
            <td class="px-4 py-3 text-sm">
              <button
                v-if="asDoc(row).linkLabel && linkRoute(asDoc(row)) && !isFixed"
                type="button"
                class="text-left text-gray-800 hover:text-brand-500 dark:text-white/90"
                @click="router.push(linkRoute(asDoc(row))!)"
              >{{ asDoc(row).linkLabel }}</button>
              <span v-else class="text-gray-500 dark:text-gray-400">{{ asDoc(row).linkLabel ?? '—' }}</span>
            </td>
            <td class="px-4 py-3 text-sm whitespace-nowrap text-gray-500">{{ formatShortDate(asDoc(row).createdAt) }}</td>
            <td class="px-4 py-3 text-right"><ActionsDropdown :items="filterActions(actionsFor(asDoc(row)))" /></td>
          </template>
        </DataTable>
        <div class="border-t border-gray-200 dark:border-gray-800">
          <BasePagination v-bind="paginationProps" :show-page-size="true" @update:current-page="(p: number) => (page = p)" @update:page-size="(s: number) => { pageSize = s; page = 1 }" />
        </div>
      </template>
    </BaseCard>

    <ProduccionDocumentUploadModal v-if="canWrite" v-model:open="uploadOpen" :fixed="fixed" :default-type="docTypeFilter || undefined" />

    <BaseModal v-model="editOpen" title="Editar documento" size="sm">
      <div class="space-y-4 p-1">
        <FormInput v-model="editDraft.title" label="Título" required />
        <FormSelect v-model="editDraft.docType" label="Tipo" :options="editTypeOptions" help="Cambia la pestaña en la que aparece el documento. El archivo y su vínculo no cambian." />
        <FormTextarea v-model="editDraft.notes" label="Notas" :rows="2" />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <BaseButton variant="outline" @click="editOpen = false">Cancelar</BaseButton>
          <BaseButton variant="primary" icon="lucide:save" :loading="update.isPending.value" @click="saveEdit">Guardar</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
