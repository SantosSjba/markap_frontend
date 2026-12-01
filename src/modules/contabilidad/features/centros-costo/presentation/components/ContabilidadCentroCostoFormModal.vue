<script setup lang="ts">
import { computed, useId } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import {
  useContabilidadCreateCostCenter,
  useContabilidadUpdateCostCenter,
} from '../composables/useContabilidadCostCenters'
import type {
  ContabilidadCostCenterDTO,
  CreateContabilidadCostCenterBody,
  UpdateContabilidadCostCenterBody,
} from '../../domain/cost-center.types'
import ContabilidadCentroCostoForm from './ContabilidadCentroCostoForm.vue'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ center?: ContabilidadCostCenterDTO | null; centers: ContabilidadCostCenterDTO[] }>()

const { canWrite } = useApplicationAccess('contabilidad')
const createMutation = useContabilidadCreateCostCenter()
const updateMutation = useContabilidadUpdateCostCenter()
const pending = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formId = `contabilidad-cc-form-${useId()}`

async function onSubmit(body: CreateContabilidadCostCenterBody | UpdateContabilidadCostCenterBody) {
  try {
    if (props.center) await updateMutation.mutateAsync({ id: props.center.id, body })
    else await createMutation.mutateAsync(body as CreateContabilidadCostCenterBody)
    open.value = false
  } catch {
    /* mensaje en el composable */
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="center ? 'Editar centro de costo' : 'Nuevo centro de costo'" size="xl" persistent>
    <ContabilidadCentroCostoForm
      v-if="open"
      :center="center"
      :centers="centers"
      :form-id="formId"
      :can-write="canWrite"
      :submitting="pending"
      @submit="onSubmit"
      @cancel="open = false"
    />
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton v-if="canWrite" type="submit" :form="formId" variant="primary" icon="lucide:save" :loading="pending" loading-text="Guardando...">
          {{ center ? 'Guardar cambios' : 'Registrar' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
