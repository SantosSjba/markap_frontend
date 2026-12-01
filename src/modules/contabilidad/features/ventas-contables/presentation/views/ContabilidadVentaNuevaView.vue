<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import { SALES_DOCUMENT_TYPE, type CreateSalesInvoiceBody } from '../../domain/sales.types'
import {
  useContabilidadCreateCustomer,
  useContabilidadCreateSalesInvoice,
  useContabilidadCustomers,
} from '../composables/useContabilidadSales'
import ContabilidadVentaForm from '../components/ContabilidadVentaForm.vue'
import ContabilidadPartyFormModal, { type PartyFormValue } from '../../../../presentation/components/ContabilidadPartyFormModal.vue'
/** Registro de un comprobante de venta (página con secciones y aside de totales). */

const route = useRoute()
const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()
const documentType = computed(() => (route.meta.documentType as string) || SALES_DOCUMENT_TYPE.FACTURA)
const isBoleta = computed(() => documentType.value === SALES_DOCUMENT_TYPE.BOLETA)
const formId = `contabilidad-venta-${useId()}`

const customerParams = computed(() => ({ activeOnly: true }))
const { data: customersData, isLoading: loadingCustomers } = useContabilidadCustomers(customerParams)
const customers = computed(() => customersData.value?.customers ?? [])

const createInvoice = useContabilidadCreateSalesInvoice()
async function onSubmit(body: CreateSalesInvoiceBody) {
  try {
    const created = await createInvoice.mutateAsync(body)
    await router.replace({ name: 'contabilidad-ventas-comprobante-detalle', params: { id: created.id } })
  } catch {
    void 0
  }
}

const formRef = ref<InstanceType<typeof ContabilidadVentaForm> | null>(null)
const customerOpen = ref(false)
const createCustomer = useContabilidadCreateCustomer()
async function onCustomer(v: PartyFormValue) {
  try {
    const c = await createCustomer.mutateAsync({
      identityDocType: v.identityDocType,
      documentNumber: v.documentNumber,
      businessName: v.businessName,
      tradeName: v.tradeName,
      address: v.address,
      email: v.email,
      phone: v.phone,
    })
    customerOpen.value = false
    formRef.value?.setCustomer(c.id)
  } catch {
    void 0
  }
}
const goBack = () =>
  router.push({ name: isBoleta.value ? 'contabilidad-ventas-boletas' : 'contabilidad-ventas-facturas' })
</script>

<template>
  <div class="w-full space-y-6">
    <PageHeader
      :title="isBoleta ? 'Nueva boleta de venta' : 'Nueva factura de venta'"
      subtitle="Se registra con su asiento automático y queda lista para emitir a SUNAT."
      back
      @back="goBack"
    />
    <BaseAlert v-if="!activePeriod" type="warning" title="Sin periodo contable">
      Seleccione un periodo abierto en la barra de contexto para registrar comprobantes.
    </BaseAlert>
    <ContabilidadVentaForm
      v-else
      ref="formRef"
      :form-id="formId"
      :default-document-type="documentType"
      :customers="customers"
      :loading-customers="loadingCustomers"
      :saving="createInvoice.isPending.value"
      @submit="onSubmit"
      @new-customer="customerOpen = true"
    />
    <ContabilidadPartyFormModal
      v-model:open="customerOpen"
      kind="customer"
      :allowed-doc-types="isBoleta ? undefined : ['6']"
      :saving="createCustomer.isPending.value"
      @submit="onCustomer"
    />
  </div>
</template>
