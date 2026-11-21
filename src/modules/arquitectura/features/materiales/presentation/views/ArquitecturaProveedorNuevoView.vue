<script setup lang="ts">
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
const { canWrite } = useApplicationAccess('arquitectura')

import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import { ARQUITECTURA_BASE_PATH } from '../../../../config/routes.constants'
import { useCreateArquitecturaMaterialSupplier } from '../composables/useArquitecturaMaterialSuppliers'
import type { CreateArquitecturaMaterialSupplierPayload } from '../../domain/suppliers.types'
import ArquitecturaSupplierForm from '../components/ArquitecturaSupplierForm.vue'

const router = useRouter()
const createMut = useCreateArquitecturaMaterialSupplier()
const goBack = () => router.push(`${ARQUITECTURA_BASE_PATH}/materiales/proveedores`)

async function onSubmit(payload: CreateArquitecturaMaterialSupplierPayload) {
  try {
    const created = await createMut.mutateAsync(payload)
    router.replace(`${ARQUITECTURA_BASE_PATH}/materiales/proveedores/${created.id}`)
  } catch {
    void 0
  }
}
</script>

<template>
  <div>
    <PageHeader title="Nuevo proveedor" subtitle="Empresa, RUC y contacto" back class="mb-6" @back="goBack" />
    <ArquitecturaSupplierForm submit-label="Registrar proveedor" :submitting="createMut.isPending.value" :can-write="canWrite" @submit="onSubmit" @cancel="goBack" />
  </div>
</template>
