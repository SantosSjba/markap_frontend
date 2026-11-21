<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateArquitecturaCatalogMaterial } from '../composables/useArquitecturaCatalogMaterials'
import type { CreateArquitecturaCatalogMaterialPayload } from '../../domain/catalog.types'
import ArquitecturaMaterialForm from '../components/ArquitecturaMaterialForm.vue'

const router = useRouter()
const createMut = useCreateArquitecturaCatalogMaterial()
const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/materiales/catalogo`)

async function onSubmit(payload: CreateArquitecturaCatalogMaterialPayload) {
  try {
    const created = await createMut.mutateAsync(payload)
    router.replace(`${ARQUITECTURA_BASE_PATH}/materiales/catalogo/${created.id}`)
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader title="Nuevo material o producto" subtitle="Datos, precio de referencia, ficha técnica e imágenes" back class="mb-6" @back="goBack" />
    <ArquitecturaMaterialForm submit-label="Registrar en catálogo" :submitting="createMut.isPending.value" :can-write="canWrite" @submit="onSubmit" @cancel="goBack" />
  </div>
</template>
