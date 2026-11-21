<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import type { ArquitecturaDocumentType } from '../../domain/document.types'
import { isArquitecturaDocumentType } from '../documentNav'
import ArquitecturaDocumentsTable from '../components/ArquitecturaDocumentsTable.vue'
/** Documentos de todos los proyectos en una sola vista; el tipo se recuerda en `?type=`. */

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
    <PageHeader title="Documentos" subtitle="Contratos, planos, renders, memorias descriptivas, facturas y actas de todos los proyectos" />
    <ArquitecturaDocumentsTable v-model:type="type" />
  </div>
</template>
