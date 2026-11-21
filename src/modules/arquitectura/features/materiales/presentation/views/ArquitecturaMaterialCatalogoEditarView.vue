<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useArquitecturaCatalogMaterialDetail, useUpdateArquitecturaCatalogMaterial } from '../composables/useArquitecturaCatalogMaterials'
import type { CreateArquitecturaCatalogMaterialPayload } from '../../domain/catalog.types'
import ArquitecturaMaterialForm from '../components/ArquitecturaMaterialForm.vue'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))
const { data: material, isLoading } = useArquitecturaCatalogMaterialDetail(id)
const updateMut = useUpdateArquitecturaCatalogMaterial(id)
const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/materiales/catalogo/${id.value}`)

async function onSubmit({ code: _code, ...payload }: CreateArquitecturaCatalogMaterialPayload) {
  try {
    await updateMut.mutateAsync(payload)
    goBack()
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader title="Editar material" :subtitle="material ? `${material.code} · ${material.name}` : 'Cargando…'" back class="mb-6" @back="goBack" />
    <LoadingState v-if="isLoading" class="py-24" />
    <ArquitecturaMaterialForm v-else-if="material" :initial="material" submit-label="Guardar cambios" :submitting="updateMut.isPending.value" :can-write="canWrite" @submit="onSubmit" @cancel="goBack" />
  </div>
</template>
