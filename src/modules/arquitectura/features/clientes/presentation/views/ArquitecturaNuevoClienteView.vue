<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateArquitecturaClient } from '../composables/useClients'
import type { ArquitecturaClientFormPayload } from '../../domain/client.types'
import ArquitecturaClienteForm from '../components/ArquitecturaClienteForm.vue'

const router = useRouter()
const createMutation = useCreateArquitecturaClient()
const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/clientes`)

async function onSubmit(payload: ArquitecturaClientFormPayload) {
  try {
    const created = await createMutation.mutateAsync(payload)
    router.push(`${ARQUITECTURA_BASE_PATH}/clientes/${created.id}`)
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader title="Nuevo cliente" subtitle="Persona o empresa, contacto y dirección" back class="mb-6" @back="goBack" />
    <ArquitecturaClienteForm
      submit-label="Registrar cliente"
      :submitting="createMutation.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
