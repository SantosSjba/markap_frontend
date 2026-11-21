<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateArquitecturaProject } from '../composables/useArquitecturaProjects'
import type { ArquitecturaProjectFormPayload } from '../../domain/project.types'
import ArquitecturaProyectoForm from '../components/ArquitecturaProyectoForm.vue'

const router = useRouter()
const createMut = useCreateArquitecturaProject()

const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/proyectos`)

async function onSubmit(payload: ArquitecturaProjectFormPayload) {
  try {
    const created = await createMut.mutateAsync(payload)
    router.push(`${ARQUITECTURA_BASE_PATH}/proyectos/${created.id}`)
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Nuevo proyecto"
      subtitle="Cliente, ubicación, alcance, equipo y condiciones económicas"
      back
      class="mb-6"
      @back="goBack"
    />
    <ArquitecturaProyectoForm
      submit-label="Crear proyecto"
      :submitting="createMut.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
