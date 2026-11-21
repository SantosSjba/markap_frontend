<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateArquitecturaTeamMember } from '../composables/useTeam'
import type { TeamMemberFormPayload } from '../../domain/team.types'
import ArquitecturaEquipoForm from '../components/ArquitecturaEquipoForm.vue'

const router = useRouter()
const createMutation = useCreateArquitecturaTeamMember()
const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/equipo`)

async function onSubmit(payload: TeamMemberFormPayload) {
  try {
    await createMutation.mutateAsync(payload)
    goBack()
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader title="Nuevo integrante" subtitle="Responsable que podrá asignarse en los proyectos" back class="mb-6" @back="goBack" />
    <ArquitecturaEquipoForm
      submit-label="Registrar integrante"
      :submitting="createMutation.isPending.value"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
