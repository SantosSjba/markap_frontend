<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import StatsCard from '@shared/presentation/components/ui/StatsCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import type { ArquitecturaDocumentType } from '../../domain/document.types'
import { isArquitecturaDocumentType } from '../documentNav'
import ArquitecturaDocumentsTable from '../components/ArquitecturaDocumentsTable.vue'
import { useArquitecturaDocumentStats } from '../composables/useArquitecturaDocuments'
/** Documentos de todos los proyectos en una sola vista; el tipo se recuerda en `?type=`. */

const { canWrite } = useApplicationAccess('arquitectura')
const table = ref<InstanceType<typeof ArquitecturaDocumentsTable> | null>(null)
const statsQuery = useArquitecturaDocumentStats(ref(undefined))
const stats = computed(() => statsQuery.data.value)

const route = useRoute()
const router = useRouter()
const isType = isArquitecturaDocumentType
const type = ref<'ALL' | ArquitecturaDocumentType>(isType(route.query.type) ? route.query.type : 'ALL')
watch(
  () => route.query.type,
  (t) => (type.value = isType(t) ? t : 'ALL'),
)
watch(type, (t) => {
  const query = { ...route.query }
  if (t === 'ALL') delete query.type
  else query.type = t
  router.replace({ query })
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Documentos" subtitle="Contratos, planos, renders, memorias descriptivas, facturas y actas de todos los proyectos">
      <template v-if="canWrite" #actions>
        <BaseButton variant="primary" icon="lucide:upload" class="w-full sm:w-auto" @click="table?.openUpload()">Subir documentos</BaseButton>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatsCard compact title="Documentos" :value="String(stats?.total ?? 0)" subtitle="en todos los proyectos" :loading="statsQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:files" :size="20" color="var(--color-primary)" /></template>
      </StatsCard>
      <StatsCard compact title="Planos" :value="String(stats?.byType.PLANO ?? 0)" subtitle="arquitectura y CAD" :loading="statsQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:ruler" :size="20" color="#2563eb" /></template>
      </StatsCard>
      <StatsCard compact title="Renders" :value="String(stats?.byType.RENDER ?? 0)" subtitle="imágenes 3D" :loading="statsQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:image" :size="20" color="#d97706" /></template>
      </StatsCard>
      <StatsCard compact title="Memorias" :value="String(stats?.byType.MEMORIA_DESCRIPTIVA ?? 0)" subtitle="descriptivas" :loading="statsQuery.isPending.value">
        <template #icon><AppIcon icon="lucide:file-text" :size="20" color="#16a34a" /></template>
      </StatsCard>
    </div>

    <ArquitecturaDocumentsTable ref="table" v-model:type="type" hide-upload-button />
  </div>
</template>
