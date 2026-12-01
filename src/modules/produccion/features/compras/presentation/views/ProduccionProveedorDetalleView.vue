<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import DataTable from '@shared/presentation/components/ui/DataTable.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import ProduccionStatusBadge from '../../../../presentation/components/ProduccionStatusBadge.vue'
import {
  useProduccionPurchaseOrdersList,
  useProduccionSupplierDetail,
  useSupplierMutations,
} from '../composables/useProduccionPurchases'
import { useProduccionAllMaterials } from '../../../inventario/presentation/composables/useProduccionInventory'
import { formatDate } from '../labels'
import type {
  CreateSupplierPayload,
  ProduccionPurchaseOrderListItem,
  ProduccionSupplierMaterialLink,
} from '../../domain/purchases.types'
import ProduccionProveedorForm from '../components/ProduccionProveedorForm.vue'

/** Ficha del proveedor: Datos · Materiales · Órdenes de compra · Documentos (`?tab=`). */
const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const TABS = [
  { id: 'datos', label: 'Datos', icon: 'lucide:building-2' },
  { id: 'materiales', label: 'Materiales', icon: 'lucide:layers' },
  { id: 'ordenes', label: 'Órdenes de compra', icon: 'lucide:shopping-cart' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)
const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'datos'
  },
  set: (tab) => {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { data: detail, isLoading, isError } = useProduccionSupplierDetail(id)
const { update, remove, linkMaterial, unlinkMaterial } = useSupplierMutations()
const { data: ordersRes } = useProduccionPurchaseOrdersList(
  computed(() => ({ page: 1, limit: 50, supplierId: id.value })),
)
const orders = computed(() => ordersRes.value?.data ?? [])
const formId = 'produccion-proveedor-ficha-form'

async function onSave(payload: CreateSupplierPayload) {
  try {
    await update.mutateAsync({ id: id.value, payload })
  } catch {
    void 0
  }
}

async function confirmDelete() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar proveedor?',
    text: detail.value?.companyName,
    confirmText: 'Eliminar',
  })
  if (!ok) return
  try {
    await remove.mutateAsync(id.value)
    void router.push(`${PRODUCCION_BASE_PATH}/compras/proveedores`)
  } catch {
    void 0
  }
}

// Materiales vinculados
const { data: materialsRes } = useProduccionAllMaterials(ref({}))
const linkedIds = computed(() => new Set((detail.value?.materialLinks ?? []).map((l) => l.materialId)))
const materialOptions = computed(() =>
  (materialsRes.value?.data ?? [])
    .filter((m) => !linkedIds.value.has(m.id))
    .map((m) => ({ value: m.id, label: `${m.code} · ${m.name}` })),
)
const showLink = ref(false)
const linkMaterialId = ref('')
const linkSku = ref('')
const linkNotes = ref('')
function openLink() {
  linkMaterialId.value = ''
  linkSku.value = ''
  linkNotes.value = ''
  showLink.value = true
}
async function saveLink() {
  if (!linkMaterialId.value) return
  try {
    await linkMaterial.mutateAsync({
      supplierId: id.value,
      materialId: linkMaterialId.value,
      supplierSku: linkSku.value.trim() || null,
      notes: linkNotes.value.trim() || null,
    })
    showLink.value = false
  } catch {
    void 0
  }
}
async function unlink(link: ProduccionSupplierMaterialLink) {
  const ok = await markapAlert.confirmDanger({
    title: '¿Quitar vínculo?',
    text: link.materialName,
    confirmText: 'Quitar',
  })
  if (!ok) return
  try {
    await unlinkMaterial.mutateAsync(link.id)
  } catch {
    void 0
  }
}

const linkColumns = [
  { key: 'material', label: 'Material', align: 'left' as const },
  { key: 'category', label: 'Categoría', align: 'left' as const },
  { key: 'sku', label: 'SKU proveedor', help: 'Código con que el proveedor identifica este material.', align: 'left' as const },
  { key: 'actions', label: '', align: 'right' as const },
]
const orderColumns = [
  { key: 'code', label: 'Orden', align: 'left' as const },
  { key: 'status', label: 'Estado', align: 'left' as const },
  { key: 'orderedAt', label: 'Fecha', align: 'left' as const },
  { key: 'expectedAt', label: 'Entrega esperada', align: 'left' as const },
  { key: 'total', label: 'Total', align: 'right' as const },
]
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="detail?.companyName ?? 'Proveedor'"
      :subtitle="detail ? `RUC ${detail.ruc}` : 'Ficha del proveedor'"
      back
      @back="router.push(`${PRODUCCION_BASE_PATH}/compras/proveedores`)"
    >
      <template #badges>
        <Badge v-if="detail" :variant="detail.isActive ? 'success' : 'neutral'">{{ detail.isActive ? 'Activo' : 'Inactivo' }}</Badge>
      </template>
      <template #actions>
        <BaseButton v-if="detail && canAdmin" variant="danger" :loading="remove.isPending.value" @click="confirmDelete">Eliminar</BaseButton>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" class="py-24" />
    <p v-else-if="isError || !detail" class="py-16 text-center text-sm text-gray-500">No se encontró el proveedor.</p>

    <template v-else>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Moneda habitual" :value="detail.defaultCurrency">
          <template #icon><AppIcon icon="lucide:coins" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Plazo de pago" help="Días de crédito que da el proveedor para pagar. Es un dato de referencia." :value="detail.paymentTermsDays != null ? `${detail.paymentTermsDays} días` : '—'">
          <template #icon><AppIcon icon="lucide:calendar-clock" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Materiales" :value="String(detail.materialLinks.length)" subtitle="vinculados">
          <template #icon><AppIcon icon="lucide:package" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Órdenes de compra" :value="String(ordersRes?.total ?? 0)">
          <template #icon><AppIcon icon="lucide:shopping-cart" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <ProduccionProveedorForm
        v-if="activeTab === 'datos'"
        variant="page"
        :form-id="formId"
        :initial="detail"
        submit-label="Guardar cambios"
        :submitting="update.isPending.value"
        :can-write="canWrite"
        @submit="onSave"
      />

      <BaseCard v-else-if="activeTab === 'materiales'" padding="none" class="block overflow-hidden">
        <div class="flex items-center justify-between gap-3 border-b border-gray-200 p-4 dark:border-gray-800">
          <h3 class="min-w-0 text-sm font-semibold text-gray-800 dark:text-white/90">Materiales que suministra</h3>
          <BaseButton v-if="canWrite" variant="outline" size="sm" class="shrink-0" @click="openLink">
            <AppIcon icon="lucide:link" :size="16" class="mr-1" />
            Vincular material
          </BaseButton>
        </div>
        <DataTable :columns="linkColumns" :data="detail.materialLinks" empty-text="Sin materiales vinculados." row-key="id">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <span class="block text-sm font-medium text-gray-800 dark:text-white/90">{{ (row as ProduccionSupplierMaterialLink).materialName }}</span>
              <span class="block font-mono text-xs text-gray-400 dark:text-gray-500">{{ (row as ProduccionSupplierMaterialLink).materialCode }}</span>
            </td>
            <td class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{{ (row as ProduccionSupplierMaterialLink).category }}</td>
            <td class="px-4 py-3 text-sm">{{ (row as ProduccionSupplierMaterialLink).supplierSku ?? '—' }}</td>
            <td class="px-4 py-3 text-right">
              <BaseButton v-if="canWrite" variant="link" class="text-error-500 dark:text-error-400" @click="unlink(row as ProduccionSupplierMaterialLink)">Quitar</BaseButton>
            </td>
          </template>
        </DataTable>
      </BaseCard>

      <BaseCard v-else-if="activeTab === 'ordenes'" padding="none" class="block overflow-hidden">
        <DataTable :columns="orderColumns" :data="orders" empty-text="Aún no hay órdenes de compra para este proveedor." row-key="id">
          <template #row="{ row }">
            <td class="px-4 py-3">
              <RouterLink
                :to="`${PRODUCCION_BASE_PATH}/compras/ordenes/${(row as ProduccionPurchaseOrderListItem).id}`"
                class="font-mono text-sm font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
              >
                {{ (row as ProduccionPurchaseOrderListItem).code }}
              </RouterLink>
            </td>
            <td class="px-4 py-3"><ProduccionStatusBadge kind="purchaseOrder" :status="(row as ProduccionPurchaseOrderListItem).status" /></td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDate((row as ProduccionPurchaseOrderListItem).orderedAt) }}</td>
            <td class="px-4 py-3 text-sm whitespace-nowrap">{{ formatDate((row as ProduccionPurchaseOrderListItem).expectedAt) }}</td>
            <td class="px-4 py-3 text-right text-sm font-medium whitespace-nowrap tabular-nums">
              {{ format((row as ProduccionPurchaseOrderListItem).total, (row as ProduccionPurchaseOrderListItem).currency) }}
            </td>
          </template>
        </DataTable>
      </BaseCard>

      <ProduccionDocumentsTable v-else :fixed="{ supplierId: id }" />
    </template>

    <BaseModal v-model="showLink" title="Vincular material" size="md">
      <div class="space-y-4">
        <FormSelect v-model="linkMaterialId" label="Material" required :options="materialOptions" help="Material que este proveedor vende. Quedará listado en su ficha y en el detalle del material." />
        <FormInput v-model="linkSku" label="SKU del proveedor (opcional)" help="Código con que el proveedor identifica este producto en su catálogo o factura. Ayuda a pedirlo sin confusiones." />
        <FormTextarea v-model="linkNotes" label="Notas" :rows="2" />
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" @click="showLink = false">Cancelar</BaseButton>
          <BaseButton variant="primary" :disabled="!linkMaterialId" :loading="linkMaterial.isPending.value" @click="saveLink">Vincular</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
