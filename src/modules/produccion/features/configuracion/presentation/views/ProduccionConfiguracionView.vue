<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseTabs from '@shared/presentation/components/ui/BaseTabs.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import {
  useProduccionConfigBootstrap,
  useProduccionSaveDocumentTypes,
  useProduccionSaveFurnitureCategories,
  useProduccionSaveMaterialCategories,
  useProduccionSavePaymentMethods,
  useProduccionSaveProductionStages,
  useProduccionSaveUnits,
} from '../composables/useProduccionConfig'
import ProduccionFlujoTab from '../components/ProduccionFlujoTab.vue'
import ProduccionDefaultsForm from '../components/ProduccionDefaultsForm.vue'
import ProduccionCatalogEditor from '../components/ProduccionCatalogEditor.vue'
import ProduccionNumeracionTab from '../components/ProduccionNumeracionTab.vue'
import type { HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'

/**
 * Configuración de Producción:
 * - Flujo del negocio: cómo avanza un pedido, paso a paso.
 * - Parametrización: valores por defecto, catálogos y numeración (cada sub-pestaña se guarda por separado).
 */
const { canWrite } = useApplicationAccess('produccion')
const route = useRoute()
const router = useRouter()

const tabs = [
  { id: 'flujo', label: 'Flujo del negocio', icon: 'lucide:workflow' },
  { id: 'parametros', label: 'Parametrización', icon: 'lucide:sliders-horizontal' },
] as const
type Tab = (typeof tabs)[number]['id']
const activeTab = computed<Tab>({
  get: () => (route.query.tab === 'parametros' ? 'parametros' : 'flujo'),
  set: (tab) => void router.replace({ query: { ...route.query, tab, sub: undefined } }),
})

const subTabs = [
  { id: 'defaults', label: 'Valores por defecto', icon: 'lucide:sliders-horizontal' },
  { id: 'muebles', label: 'Categorías de mueble', icon: 'lucide:armchair' },
  { id: 'materiales', label: 'Categorías de material', icon: 'lucide:boxes' },
  { id: 'unidades', label: 'Unidades', icon: 'lucide:ruler' },
  { id: 'etapas', label: 'Etapas de producción', icon: 'lucide:workflow' },
  { id: 'documentos', label: 'Tipos de documento', icon: 'lucide:file-badge' },
  { id: 'pagos', label: 'Métodos de pago', icon: 'lucide:credit-card' },
  { id: 'numeracion', label: 'Numeración', icon: 'lucide:hash' },
] as const
type SubTab = (typeof subTabs)[number]['id']
const activeSub = computed<SubTab>({
  get: () => subTabs.find((t) => t.id === route.query.sub)?.id ?? 'defaults',
  set: (sub) => void router.replace({ query: { ...route.query, sub } }),
})

/** Ayuda «?» de cada catálogo: qué significa cada columna. */
const COMMON_HELP: HelpTooltipItem[] = [
  { term: 'Código', text: 'Identificador corto interno (ej. tableros). Una vez guardado ya no se puede cambiar.' },
  { term: 'Etiqueta', text: 'Nombre que se ve en las pantallas. Puede cambiarlo cuando quiera.' },
  { term: 'Activo', text: 'Lo guardado no se borra: se desactiva para que deje de aparecer al elegir.' },
  { term: 'Orden', text: 'Use las flechas para cambiar el orden en que aparecen en las listas.' },
]
const helpFor = (extra: HelpTooltipItem[] = []): HelpTooltipItem[] => [...extra, ...COMMON_HELP]
const HELP = {
  muebles: helpFor([{ term: 'Para qué sirve', text: 'Agrupa los muebles del catálogo (ej. Closets, Cocinas) para buscarlos y filtrarlos.' }]),
  materiales: helpFor([
  { term: 'Para qué sirve', text: 'Agrupa los materiales del almacén (ej. Tableros, Herrajes).' },
  { term: 'Desperdicio', text: 'Si está activo, al costear se suma el % de desperdicio a los materiales de esta categoría. Ej.: tableros sí, herrajes no.' },
  ]),
  unidades: helpFor([{ term: 'Para qué sirve', text: 'Unidades en que se compra y se controla el stock (ej. plancha, unidad, metro, galón).' }]),
  etapas: [
  { term: 'Para qué sirve', text: 'Pasos por los que pasa una orden de trabajo en el taller (ej. corte, armado, acabado).' },
  { term: 'Código', text: 'Las etapas son fijas: no se agregan ni se quitan. Solo puede cambiar su nombre y su orden.' },
  { term: 'Etiqueta', text: 'Nombre que se ve en las pantallas. Puede cambiarlo cuando quiera.' },
  { term: 'Orden', text: 'Use las flechas para cambiar el orden en que aparecen en las listas.' },
  ],
  documentos: helpFor([{ term: 'Para qué sirve', text: 'Tipos para clasificar los archivos que se suben (ej. plano, contrato, factura).' }]),
  pagos: helpFor([{ term: 'Para qué sirve', text: 'Formas de pago que se eligen al registrar adelantos y saldos (ej. Efectivo, Yape, Transferencia).' }]),
}

const { data: boot, isLoading, isError, error, refetch } = useProduccionConfigBootstrap()
const { mutate: saveFurniture, isPending: savingFurniture } = useProduccionSaveFurnitureCategories()
const { mutate: saveMaterials, isPending: savingMaterials } = useProduccionSaveMaterialCategories()
const { mutate: saveUnits, isPending: savingUnits } = useProduccionSaveUnits()
const { mutate: saveStages, isPending: savingStages } = useProduccionSaveProductionStages()
const { mutate: saveDocTypes, isPending: savingDocTypes } = useProduccionSaveDocumentTypes()
const { mutate: savePayments, isPending: savingPayments } = useProduccionSavePaymentMethods()
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Configuración" subtitle="Cómo funciona un pedido y los valores y catálogos que usa" icon="lucide:settings" />

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <ProduccionFlujoTab v-if="activeTab === 'flujo'" />

    <template v-else>
      <LoadingState v-if="isLoading" />
      <BaseCard v-else-if="isError || !boot" padding="lg" class="block space-y-3 text-center">
        <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudo cargar la configuración</p>
        <p class="mx-auto max-w-lg text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton type="button" variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </BaseCard>

      <template v-else>
        <BaseTabs v-model="activeSub" :tabs="subTabs" variant="segmented" />

        <ProduccionDefaultsForm v-if="activeSub === 'defaults'" :settings="boot.settings" :can-write="canWrite" :base-currency-locked="!!boot.baseCurrencyLocked" />

        <ProduccionCatalogEditor
          v-else-if="activeSub === 'muebles'"
          title="Categorías de mueble"
          :help-items="HELP.muebles"
          subtitle="Clasifican el catálogo de muebles"
          icon="lucide:armchair"
          add-label="Agregar categoría"
          :rows="boot.furnitureCategories"
          :can-write="canWrite"
          :saving="savingFurniture"
          @save="(rows) => saveFurniture(rows as never)"
        />
        <ProduccionCatalogEditor
          v-else-if="activeSub === 'materiales'"
          title="Categorías de material"
          :help-items="HELP.materiales"
          subtitle="Agrupan el inventario; «Desperdicio» aplica el % de desperdicio al costear"
          icon="lucide:boxes"
          add-label="Agregar categoría"
          show-waste
          :rows="boot.materialCategories"
          :can-write="canWrite"
          :saving="savingMaterials"
          @save="(rows) => saveMaterials(rows as never)"
        />
        <ProduccionCatalogEditor
          v-else-if="activeSub === 'unidades'"
          title="Unidades"
          :help-items="HELP.unidades"
          subtitle="Unidades de medida de materiales e inventario"
          icon="lucide:ruler"
          add-label="Agregar unidad"
          :rows="boot.units"
          :can-write="canWrite"
          :saving="savingUnits"
          @save="(rows) => saveUnits(rows as never)"
        />
        <ProduccionCatalogEditor
          v-else-if="activeSub === 'etapas'"
          title="Etapas de producción"
          :help-items="HELP.etapas"
          subtitle="Orden y nombre de las etapas de las órdenes de trabajo; los códigos son fijos"
          icon="lucide:workflow"
          key-field="stageKey"
          :editable-list="false"
          :rows="boot.productionStages"
          :can-write="canWrite"
          :saving="savingStages"
          @save="(rows) => saveStages(rows as never)"
        />
        <ProduccionCatalogEditor
          v-else-if="activeSub === 'documentos'"
          title="Tipos de documento"
          :help-items="HELP.documentos"
          subtitle="Clasifican los archivos de clientes, pedidos y compras"
          icon="lucide:file-badge"
          add-label="Agregar tipo"
          :rows="boot.documentTypes ?? []"
          :can-write="canWrite"
          :saving="savingDocTypes"
          @save="(rows) => saveDocTypes(rows as never)"
        />
        <ProduccionCatalogEditor
          v-else-if="activeSub === 'pagos'"
          title="Métodos de pago"
          :help-items="HELP.pagos"
          subtitle="Opciones al registrar adelantos y saldos"
          icon="lucide:credit-card"
          add-label="Agregar método"
          :rows="boot.paymentMethods ?? []"
          :can-write="canWrite"
          :saving="savingPayments"
          @save="(rows) => savePayments(rows as never)"
        />
        <ProduccionNumeracionTab v-else :series="boot.numbering" :can-write="canWrite" />
      </template>
    </template>
  </div>
</template>
