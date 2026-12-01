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
import ContabilidadContextSettingsPanel from '../../../../presentation/components/ContabilidadContextSettingsPanel.vue'
import { queryString } from '../../../../presentation/utils/contabilidad-format'
import { useContabilidadConfigBootstrap } from '../composables/useContabilidadConfig'
import ContabilidadEmpresaTab from '../components/ContabilidadEmpresaTab.vue'
import ContabilidadTributarioTab from '../components/ContabilidadTributarioTab.vue'
import ContabilidadSeriesTab from '../components/ContabilidadSeriesTab.vue'
/**
 * Configuración de Contabilidad (pestañas sincronizadas con `?tab=`):
 * contexto (empresa y periodo activos), empresa (RUC y domicilio), tributario y series.
 */

const { canWrite } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()

const tabs = [
  { id: 'contexto', label: 'Contexto contable', icon: 'lucide:calendar-range' },
  { id: 'empresa', label: 'Empresa', icon: 'lucide:building-2' },
  { id: 'tributario', label: 'Tributario', icon: 'lucide:landmark' },
  { id: 'series', label: 'Series y numeración', icon: 'lucide:hash' },
] as const
type Tab = (typeof tabs)[number]['id']

const activeTab = computed<Tab>({
  get: () => {
    const q = queryString(route.query.tab)
    if (q === 'numeracion') return 'series'
    return tabs.find((t) => t.id === q)?.id ?? 'contexto'
  },
  set: (tab) => void router.replace({ query: { ...route.query, tab } }),
})

const { data: boot, isLoading, isError, error, refetch } = useContabilidadConfigBootstrap()
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Configuración"
      subtitle="Empresa, parámetros tributarios y series de comprobantes"
      :help-items="[
        { term: 'Contexto contable', text: 'Empresa (RUC) y periodo con los que trabaja todo el módulo.', icon: 'lucide:calendar-range' },
        { term: 'Empresa', text: 'Datos fiscales que salen en comprobantes, libros y reportes.', icon: 'lucide:building-2' },
        { term: 'Tributario', text: 'Régimen de renta, tasa de IGV, designaciones SUNAT y SIRE.', icon: 'lucide:landmark' },
        { term: 'Series y numeración', text: 'Serie SUNAT y correlativo de facturas, boletas y notas.', icon: 'lucide:hash' },
      ]"
    />

    <BaseTabs v-model="activeTab" :tabs="tabs" />

    <ContabilidadContextSettingsPanel v-if="activeTab === 'contexto'" />

    <template v-else>
      <LoadingState v-if="isLoading" />
      <BaseCard v-else-if="isError || !boot" padding="lg" class="block space-y-3 text-center">
        <p class="text-sm font-medium text-gray-800 dark:text-white/90">No se pudo cargar la configuración</p>
        <p class="mx-auto max-w-lg text-xs text-gray-500 dark:text-gray-400">{{ getApiErrorMessage(error) }}</p>
        <BaseButton type="button" variant="outline" size="sm" @click="() => refetch()">Reintentar</BaseButton>
      </BaseCard>

      <template v-else>
        <ContabilidadEmpresaTab
          v-if="activeTab === 'empresa'"
          :company="boot.company"
          :can-write="canWrite"
        />
        <ContabilidadTributarioTab
          v-else-if="activeTab === 'tributario'"
          :settings="boot.settings"
          :can-write="canWrite"
        />
        <ContabilidadSeriesTab v-else :series="boot.documentSeries ?? []" :can-write="canWrite" />
      </template>
    </template>
  </div>
</template>
