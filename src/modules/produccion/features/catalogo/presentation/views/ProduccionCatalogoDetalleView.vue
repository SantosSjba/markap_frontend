<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import ProduccionDocumentsTable from '../../../documentos/presentation/components/ProduccionDocumentsTable.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionFurnitureCategoryOptions } from '../../../configuracion/presentation/composables/useProduccionConfigOptions'
import {
  useDeleteProduccionCatalogItem,
  usePromoteProduccionCatalogItem,
  useProduccionCatalogDetail,
  useProduccionFurnitureCostingPreview,
  useUpdateProduccionCatalogItem,
} from '../composables/useProduccionCatalog'
import { formatDimensions } from '../labels'
import {
  bomDraftsFromDetail,
  bomDraftsToPayload,
  isBomDraftComplete,
  type BomLineDraft,
} from '../bom-draft'
import type { CreateProduccionFurniturePayload, FurnitureCostingQuery } from '../../domain/catalog.types'
import ProduccionFurnitureBomEditor from '../components/ProduccionFurnitureBomEditor.vue'
import ProduccionMuebleForm from '../components/ProduccionMuebleForm.vue'
import ProduccionManoObraTab from '../components/ProduccionManoObraTab.vue'
import ProduccionGastosTab from '../components/ProduccionGastosTab.vue'
import ProduccionCosteoTab from '../components/ProduccionCosteoTab.vue'
/** Ficha del mueble: Resumen · BOM · Mano de obra · Gastos · Costeo · Ventas · Documentos (`?tab=`). */

const { canWrite, canAdmin } = useApplicationAccess('produccion')
const { format, baseCurrency } = useProduccionMoney()
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'lucide:layout-dashboard' },
  { id: 'bom', label: 'BOM', icon: 'lucide:layers' },
  { id: 'mano-obra', label: 'Mano de obra', icon: 'lucide:hammer' },
  { id: 'gastos', label: 'Gastos', icon: 'lucide:coins' },
  { id: 'costeo', label: 'Costeo', icon: 'lucide:calculator' },
  { id: 'ventas', label: 'Ventas', icon: 'lucide:trending-up' },
  { id: 'documentos', label: 'Documentos', icon: 'lucide:files' },
] as const
type TabId = (typeof TABS)[number]['id']
const isTab = (v: unknown): v is TabId => TABS.some((t) => t.id === v)

const activeTab = computed<TabId>({
  get: () => {
    const q = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    return isTab(q) ? q : 'resumen'
  },
  set: (tab) => {
    void router.replace({ query: { ...route.query, tab } })
  },
})

const { data: detail, isLoading, isError } = useProduccionCatalogDetail(id)
const updateMut = useUpdateProduccionCatalogItem(id)
const deleteMut = useDeleteProduccionCatalogItem()
const promoteMut = usePromoteProduccionCatalogItem()
const { options: categoryOptions, defaultCategory } = useProduccionFurnitureCategoryOptions()

// BOM
const bomLines = ref<BomLineDraft[]>([])
const bomSnapshot = ref('[]')
const bomDirty = computed(() => JSON.stringify(bomLines.value) !== bomSnapshot.value)
let bomLoadedFor = ''
// Recarga los borradores solo al cambiar de mueble o si no hay cambios sin guardar
watch(
  detail,
  (d) => {
    if (!d) return
    if (d.id === bomLoadedFor && bomDirty.value) return
    bomLoadedFor = d.id
    bomLines.value = bomDraftsFromDetail(d.bomLines)
    bomSnapshot.value = JSON.stringify(bomLines.value)
  },
  { immediate: true },
)
onBeforeRouteLeave(async (to, from) => {
  if (!bomDirty.value) return true
  if (to.params.id === from.params.id && to.path === from.path) return true
  return markapAlert.confirmDanger({
    title: 'Cambios sin guardar',
    text: 'Hay cambios sin guardar en el BOM. Si sale de la ficha se perderán.',
    confirmText: 'Salir sin guardar',
  })
})
const incompleteIdx = computed(() =>
  bomLines.value.flatMap((l, i) => (isBomDraftComplete(l) ? [] : [i + 1])),
)
const incompleteBom = computed(() => incompleteIdx.value.length)

// Costeo de referencia (KPIs): utilidad y moneda por defecto
const costingQuery = ref<FurnitureCostingQuery>({})
const { data: kpiCosting } = useProduccionFurnitureCostingPreview(id, costingQuery)
const refCurrencyIsBase = computed(
  () => !!detail.value && detail.value.referencePriceCurrency === baseCurrency.value,
)
const marginPercent = computed(() => {
  const price = detail.value?.referencePrice ?? 0
  const cost = kpiCosting.value?.breakdown.total
  if (!refCurrencyIsBase.value || cost == null || price <= 0) return null
  return ((price - cost) / price) * 100
})

const sortedImages = computed(() =>
  detail.value ? [...detail.value.images].sort((a, b) => a.sortOrder - b.sortOrder) : [],
)
const formId = `produccion-mueble-edit-${useId()}`

async function saveFicha(payload: CreateProduccionFurniturePayload) {
  const { code: _code, ...rest } = payload
  void _code
  try {
    await updateMut.mutateAsync(rest)
  } catch {
    void 0
  }
}

async function saveBom() {
  if (incompleteBom.value) {
    void markapAlert.toast.error(
      'Hay líneas incompletas',
      `Revise la(s) línea(s) ${incompleteIdx.value.join(', ')}: cada una necesita material (o nombre y unidad) y una cantidad mayor a 0.`,
    )
    return
  }
  try {
    await updateMut.mutateAsync({ bomLines: bomDraftsToPayload(bomLines.value) })
    // Lo guardado ya no es un cambio pendiente (el watch de `detail` no recarga mientras hay cambios)
    bomSnapshot.value = JSON.stringify(bomLines.value)
  } catch {
    void 0
  }
}

function resetBom() {
  if (detail.value) bomLines.value = bomDraftsFromDetail(detail.value.bomLines)
}

async function remove() {
  const ok = await markapAlert.confirmDanger({
    title: '¿Eliminar mueble?',
    text: 'Se quitará del catálogo. Las cotizaciones existentes no se modifican.',
    confirmText: 'Eliminar',
  })
  if (!ok) return
  await deleteMut.mutateAsync(id.value)
  await router.replace(`${PRODUCCION_BASE_PATH}/catalogo`)
}

// Guardar a medida en catálogo
const showPromote = ref(false)
const promoteCategory = ref('')
function openPromote() {
  promoteCategory.value = detail.value?.category || defaultCategory.value
  showPromote.value = true
}
async function promote() {
  if (!promoteCategory.value) return
  try {
    await promoteMut.mutateAsync({ id: id.value, category: promoteCategory.value })
    showPromote.value = false
  } catch {
    void 0
  }
}

const goBack = () => router.push(`${PRODUCCION_BASE_PATH}/catalogo`)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="detail?.name ?? 'Mueble'"
      :subtitle="detail ? `${detail.code} · ${detail.category}` : 'Ficha del mueble'"
      back
      @back="goBack"
    >
      <template #badges>
        <template v-if="detail">
          <Badge :variant="detail.isActive ? 'success' : 'neutral'">{{ detail.isActive ? 'Activo' : 'Inactivo' }}</Badge>
          <Badge v-if="detail.isCustom" variant="info">A medida</Badge>
        </template>
      </template>
      <template #actions>
        <div v-if="detail" class="flex flex-wrap gap-2">
          <BaseButton v-if="canWrite && detail.isCustom" variant="outline" icon="lucide:book-plus" @click="openPromote">
            Guardar en catálogo
          </BaseButton>
          <BaseButton v-if="canAdmin" variant="danger" :loading="deleteMut.isPending.value" @click="remove">Eliminar</BaseButton>
        </div>
      </template>
    </PageHeader>

    <LoadingState v-if="isLoading" class="py-24" />
    <p v-else-if="isError || !detail" class="py-16 text-center text-sm text-gray-500">No se encontró el mueble.</p>

    <template v-else>
      <div
        v-if="detail.isCustom"
        class="flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
      >
        <AppIcon icon="lucide:ruler" :size="18" />
        <span>
          A medida para <strong>{{ detail.customClientName || 'cliente sin nombre' }}</strong>
          <template v-if="detail.originQuotationId">
            ·
            <RouterLink class="underline" :to="`${PRODUCCION_BASE_PATH}/ventas/cotizaciones/${detail.originQuotationId}`">
              ver cotización de origen
            </RouterLink>
          </template>
        </span>
        <HelpTooltip
          :size="14"
          width="w-72"
          text="Ficha hecha para un solo cliente. No aparece en el catálogo ni se fabrica para stock hasta que use «Guardar en catálogo»."
        />
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatsCard compact title="Precio ref." help="Precio referencial de venta de una unidad. Sirve para comparar con el costo." :value="format(detail.referencePrice, detail.referencePriceCurrency as 'PEN' | 'USD' | 'EUR')" :subtitle="formatDimensions(detail.widthCm, detail.depthCm, detail.heightCm)">
          <template #icon><AppIcon icon="lucide:tag" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Costo total" help="Costo de una unidad: materiales de la lista (con merma), mano de obra y gastos de la ficha." :value="kpiCosting ? format(kpiCosting.breakdown.total) : '—'" :subtitle="`${detail.bomLines.length} líneas BOM`">
          <template #icon><AppIcon icon="lucide:calculator" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Margen sobre precio ref." help="(Precio ref. − costo) ÷ precio ref. Solo se calcula si el precio está en la moneda base." :value="marginPercent == null ? '—' : `${marginPercent.toFixed(1)} %`" :subtitle="refCurrencyIsBase ? undefined : 'moneda distinta a la base'">
          <template #icon><AppIcon icon="lucide:percent" :size="20" /></template>
        </StatsCard>
        <StatsCard compact title="Stock terminado" help="Unidades ya fabricadas en almacén, listas para vender desde stock." :value="String(detail.finishedStockQty)" :subtitle="detail.finishedStockQty > 0 ? `costo prom. ${format(detail.finishedStockAvgCost)}` : 'sin unidades'">
          <template #icon><AppIcon icon="lucide:package-check" :size="20" /></template>
        </StatsCard>
      </div>

      <BaseTabs v-model="activeTab" :tabs="TABS" />

      <!-- Resumen -->
      <div v-if="activeTab === 'resumen'" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div class="space-y-6 xl:col-span-2">
          <ProduccionMuebleForm
            variant="inline"
            :initial="detail"
            :form-id="formId"
            submit-label="Guardar cambios"
            :submitting="updateMut.isPending.value"
            :can-write="canWrite"
            @submit="saveFicha"
          />
          <div v-if="canWrite" class="flex justify-end">
            <BaseButton type="submit" :form="formId" variant="primary" icon="lucide:save" class="w-full sm:w-auto" :loading="updateMut.isPending.value">
              Guardar cambios
            </BaseButton>
          </div>
        </div>
        <FormSectionCard title="Imágenes" subtitle="Fotos de referencia del mueble" class="xl:sticky xl:top-24">
          <div v-if="sortedImages.length" class="grid grid-cols-2 gap-3">
            <a
              v-for="img in sortedImages"
              :key="img.id"
              :href="img.url"
              target="_blank"
              rel="noopener noreferrer"
              class="aspect-square overflow-hidden rounded-lg border border-gray-200 dark:border-gray-800"
            >
              <img :src="img.url" alt="" class="h-full w-full object-cover" loading="lazy" />
            </a>
          </div>
          <p v-else class="text-sm text-gray-400">Sin imágenes. Agregue URLs en la ficha.</p>
        </FormSectionCard>
      </div>

      <!-- BOM -->
      <div v-else-if="activeTab === 'bom'" class="space-y-3">
        <ProduccionFurnitureBomEditor
          v-model="bomLines"
          :costing-lines="kpiCosting?.lines.bom ?? []"
          :dirty="bomDirty"
          :can-write="canWrite"
        />
        <div v-if="canWrite" class="flex flex-wrap items-center justify-end gap-3">
          <span v-if="incompleteBom" class="w-full text-theme-xs text-warning-600 sm:w-auto dark:text-warning-500">
            {{ incompleteBom }} línea(s) incompleta(s) no se guardarán.
          </span>
          <BaseButton v-if="bomDirty" variant="ghost" type="button" class="flex-1 sm:flex-none" @click="resetBom">Descartar cambios</BaseButton>
          <BaseButton variant="primary" icon="lucide:save" class="flex-1 sm:flex-none" :disabled="!bomDirty" :loading="updateMut.isPending.value" @click="saveBom">
            Guardar BOM
          </BaseButton>
        </div>
      </div>

      <ProduccionManoObraTab v-else-if="activeTab === 'mano-obra'" :furniture-id="id" :can-write="canWrite" />
      <ProduccionGastosTab v-else-if="activeTab === 'gastos'" :furniture-id="id" :can-write="canWrite" />
      <ProduccionCosteoTab v-else-if="activeTab === 'costeo'" :furniture-id="id" :can-write="canWrite" />

      <BaseCard v-else-if="activeTab === 'ventas'" class="block py-10 text-center">
        <AppIcon icon="lucide:file-text" :size="32" class="mx-auto mb-3 text-gray-400" />
        <p class="text-sm font-medium text-gray-800 dark:text-white/90">Cotizaciones y pedidos</p>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Disponible cuando se habiliten las cotizaciones nuevas.</p>
      </BaseCard>

      <ProduccionDocumentsTable v-else :fixed="{ furnitureId: id }" />
    </template>

    <BaseModal v-model="showPromote" title="Guardar en catálogo" size="sm">
      <div class="space-y-3">
        <p class="text-sm text-gray-500 dark:text-gray-400">
          El mueble a medida pasará a formar parte del catálogo con un código nuevo. El código anterior se conserva como referencia.
        </p>
        <FormSelect
          v-model="promoteCategory"
          :options="categoryOptions"
          label="Categoría"
          required
          help="Grupo del catálogo donde aparecerá. El código nuevo se arma con esta categoría (MUE-<CAT>-nnnn)."
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <BaseButton variant="outline" type="button" @click="showPromote = false">Cancelar</BaseButton>
          <BaseButton variant="primary" :disabled="!promoteCategory" :loading="promoteMut.isPending.value" @click="promote">
            Guardar en catálogo
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>
