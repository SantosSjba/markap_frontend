<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('produccion')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateProduccionClient } from '../composables/useClients'
import type { ProduccionClientFormPayload } from '../../domain/client.types'
import ProduccionClienteForm from '../components/ProduccionClienteForm.vue'

const router = useRouter()
const createMutation = useCreateProduccionClient()
const goBack = () => router.push(`${PRODUCCION_BASE_PATH}/clientes`)

async function onSubmit(payload: ProduccionClientFormPayload) {
  try {
    await createMutation.mutateAsync(payload)
    await createMutation.invalidateList()
    goBack()
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Nuevo cliente"
      subtitle="Cliente residencial o corporativo, contacto y dirección"
      back
      class="mb-6"
      @back="goBack"
    />
    <ProduccionClienteForm
      submit-label="Guardar cliente"
      :submitting="createMutation.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
