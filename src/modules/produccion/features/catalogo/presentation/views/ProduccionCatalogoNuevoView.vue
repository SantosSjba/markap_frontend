<script setup lang="ts">
import { useId } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateProduccionCatalogItem } from '../composables/useProduccionCatalog'
import type { CreateProduccionFurniturePayload } from '../../domain/catalog.types'
import ProduccionMuebleForm from '../components/ProduccionMuebleForm.vue'
/** Envoltorio de página del formulario de mueble (la ruta /catalogo/nuevo sigue funcionando). */

const { canWrite } = useApplicationAccess('produccion')
const router = useRouter()
const createMut = useCreateProduccionCatalogItem()
const formId = `produccion-mueble-page-${useId()}`

const goBack = () => router.push(`${PRODUCCION_BASE_PATH}/catalogo`)

async function onSubmit(payload: CreateProduccionFurniturePayload) {
  try {
    const created = await createMut.mutateAsync(payload)
    await router.replace(`${PRODUCCION_BASE_PATH}/catalogo/${created.id}?tab=bom`)
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Nuevo mueble"
      subtitle="Defina la ficha base; luego agregue la lista de materiales y costee."
      back
      class="mb-6"
      @back="goBack"
    />
    <ProduccionMuebleForm
      :form-id="formId"
      submit-label="Crear mueble"
      :submitting="createMut.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
