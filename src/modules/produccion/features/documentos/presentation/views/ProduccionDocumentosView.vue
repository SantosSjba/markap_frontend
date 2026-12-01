<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import ExcelIcon from '@shared/presentation/components/ui/ExcelIcon.vue'
import ProduccionDocumentsTable from '../components/ProduccionDocumentsTable.vue'
/** Documentos de todo el taller en una sola vista; el tipo se recuerda en `?type=`. */

const { canWrite } = useApplicationAccess('produccion')
const route = useRoute()
const router = useRouter()
const type = ref(typeof route.query.type === 'string' ? route.query.type : '')
const table = ref<InstanceType<typeof ProduccionDocumentsTable> | null>(null)

watch(
  () => route.query.type,
  (t) => (type.value = typeof t === 'string' ? t : ''),
)
watch(type, (t) => {
  const query = { ...route.query }
  if (t) query.type = t
  else delete query.type
  void router.replace({ query })
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Documentos" subtitle="Planos, cotizaciones, guías, facturas y otros archivos de pedidos, órdenes, muebles y proveedores">
      <template #actions>
        <div class="flex flex-wrap gap-2">
          <BaseButton variant="outline" class="flex items-center gap-2" :loading="table?.isExporting" title="Exportar a Excel" @click="table?.exportExcel()">
            <ExcelIcon class="h-5 w-5" />
            Exportar
          </BaseButton>
          <BaseButton v-if="canWrite" variant="primary" icon="lucide:upload" @click="table?.openUpload()">Subir documento</BaseButton>
        </div>
      </template>
    </PageHeader>
    <ProduccionDocumentsTable ref="table" v-model:type="type" />
  </div>
</template>
