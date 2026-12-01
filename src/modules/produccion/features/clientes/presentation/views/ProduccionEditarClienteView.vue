<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('produccion')

import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import { PRODUCCION_BASE_PATH } from '../../../../config/routes.constants'
import { useProduccionClient, useUpdateProduccionClient } from '../composables/useClients'
import type { ProduccionClientFormPayload } from '../../domain/client.types'
import ProduccionClienteForm from '../components/ProduccionClienteForm.vue'

const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id ?? ''))

const { data: client, isLoading, isError } = useProduccionClient(id)
const updateMutation = useUpdateProduccionClient()

const isProduccionClient = computed(
  () => client.value?.clientType === 'RESIDENTIAL' || client.value?.clientType === 'CORPORATE',
)

// Solo se editan aquí los clientes residenciales / corporativos de Producción.
watch(
  client,
  (c) => {
    if (c && !isProduccionClient.value) void router.replace(`${PRODUCCION_BASE_PATH}/clientes`)
  },
  { immediate: true },
)
watch(isError, (e) => {
  if (e) void router.replace(`${PRODUCCION_BASE_PATH}/clientes`)
})

const goBack = () => router.push(`${PRODUCCION_BASE_PATH}/clientes/${id.value}`)

async function onSubmit(payload: ProduccionClientFormPayload) {
  try {
    await updateMutation.mutateAsync({ id: id.value, data: payload })
    await updateMutation.invalidateList()
    goBack()
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Editar cliente"
      :subtitle="client ? `${client.fullName} · ${client.documentNumber}` : 'Modificar datos del cliente'"
      back
      class="mb-6"
      @back="goBack"
    />
    <LoadingState v-if="isLoading" class="py-12" />
    <ProduccionClienteForm
      v-else-if="client && isProduccionClient"
      :initial="client"
      submit-label="Guardar cambios"
      :submitting="updateMutation.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
