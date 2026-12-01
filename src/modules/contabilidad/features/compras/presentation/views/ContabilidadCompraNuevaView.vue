<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import ContabilidadPartyFormModal, {
  type PartyFormValue,
} from '../../../../presentation/components/ContabilidadPartyFormModal.vue'
import { SUPPLIER_COUNTRY_OPTIONS, type CreatePurchaseInvoiceBody } from '../../domain/purchases.types'
import {
  useContabilidadCreatePurchaseInvoice,
  useContabilidadCreateSupplier,
  useContabilidadSuppliers,
} from '../composables/useContabilidadPurchases'
import ContabilidadCompraForm from '../components/ContabilidadCompraForm.vue'
/** Registro de un comprobante de compra (secciones + aside de totales). */

const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()
const formId = `contabilidad-compra-${useId()}`

const supplierParams = computed(() => ({ activeOnly: true }))
const { data: suppliersData, isLoading: loadingSuppliers } = useContabilidadSuppliers(supplierParams)
const suppliers = computed(() => suppliersData.value?.suppliers ?? [])

const createInvoice = useContabilidadCreatePurchaseInvoice()
async function onSubmit(body: CreatePurchaseInvoiceBody) {
  try {
    const created = await createInvoice.mutateAsync(body)
    await router.replace({ name: 'contabilidad-compras-comprobante-detalle', params: { id: created.id } })
  } catch {
    void 0
  }
}

const formRef = ref<InstanceType<typeof ContabilidadCompraForm> | null>(null)
const supplierOpen = ref(false)
const createSupplier = useContabilidadCreateSupplier()
async function onSupplier(v: PartyFormValue) {
  try {
    const s = await createSupplier.mutateAsync({
      identityDocType: v.identityDocType,
      documentNumber: v.documentNumber,
      businessName: v.businessName,
      tradeName: v.tradeName,
      address: v.address,
      email: v.email,
      phone: v.phone,
      countryCode: v.countryCode,
      isNonDomiciled: v.isNonDomiciled,
    })
    supplierOpen.value = false
    formRef.value?.setSupplier(s.id)
  } catch {
    void 0
  }
}
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      title="Registrar compra"
      subtitle="Comprobante recibido del proveedor; se registra con su asiento automático."
      back
      @back="router.push({ name: 'contabilidad-compras-facturas' })"
    />
    <BaseAlert v-if="!activePeriod" type="warning" title="Sin periodo contable">
      Seleccione un periodo abierto en la barra de contexto para registrar comprobantes.
    </BaseAlert>
    <ContabilidadCompraForm
      v-else
      ref="formRef"
      :form-id="formId"
      :suppliers="suppliers"
      :loading-suppliers="loadingSuppliers"
      :saving="createInvoice.isPending.value"
      @submit="onSubmit"
      @new-supplier="supplierOpen = true"
    />
    <ContabilidadPartyFormModal
      v-model:open="supplierOpen"
      kind="supplier"
      :country-options="[...SUPPLIER_COUNTRY_OPTIONS]"
      :saving="createSupplier.isPending.value"
      @submit="onSupplier"
    />
  </div>
</template>
