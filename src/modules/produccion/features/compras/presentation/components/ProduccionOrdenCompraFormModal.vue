<script setup lang="ts">
import { computed, reactive, useId, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import { useProduccionAllMaterials } from '../../../inventario/presentation/composables/useProduccionInventory'
import { usePurchaseOrderMutations, useProduccionAllSuppliers } from '../composables/useProduccionPurchases'
import type { ProduccionPurchaseOrderDetail } from '../../domain/purchases.types'
/**
 * ProduccionOrdenCompraFormModal — cabecera de una OC nueva (proveedor, moneda, TC, IGV, entrega, notas).
 * El backend exige al menos una línea para crear el borrador, por eso se pide la primera línea aquí;
 * el resto se agrega en el detalle.
 */

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ created: [order: ProduccionPurchaseOrderDetail] }>()

const { canWrite } = useApplicationAccess('produccion')
const { options: currencyOptions } = useCurrencyCatalog()
const { baseCurrency } = useProduccionMoney()
const { create } = usePurchaseOrderMutations()
const formId = `produccion-oc-form-${useId()}`

const { data: suppliersRes } = useProduccionAllSuppliers(
  computed(() => ({ isActive: true })),
)
const { data: materialsRes } = useProduccionAllMaterials(
  computed(() => ({ isActive: true })),
)
const suppliers = computed(() => suppliersRes.value?.data ?? [])
const supplierOptions = computed(() =>
  suppliers.value.map((s) => ({ value: s.id, label: `${s.companyName} (${s.ruc})` })),
)
const materialOptions = computed(() =>
  (materialsRes.value?.data ?? []).map((m) => ({ value: m.id, label: `${m.code} · ${m.name}` })),
)

const form = reactive({
  supplierId: '',
  currency: '' as string,
  exchangeRate: '' as number | '',
  igvEnabled: true,
  expectedAt: '',
  notes: '',
  materialId: '',
  quantity: 1 as number | '',
  unitPrice: '' as number | '',
})
const touched = reactive({ submitted: false })

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    touched.submitted = false
    form.supplierId = ''
    form.currency = baseCurrency.value
    form.exchangeRate = ''
    form.igvEnabled = true
    form.expectedAt = ''
    form.notes = ''
    form.materialId = ''
    form.quantity = 1
    form.unitPrice = ''
  },
  { immediate: true },
)
// La moneda sugerida es la habitual del proveedor
watch(
  () => form.supplierId,
  (id) => {
    const s = suppliers.value.find((x) => x.id === id)
    if (s) form.currency = s.defaultCurrency
  },
)

const needsRate = computed(() => !!form.currency && form.currency !== baseCurrency.value)
const unitPriceHint = computed(() => {
  const m = materialsRes.value?.data.find((x) => x.id === form.materialId)
  return m && form.currency === baseCurrency.value
    ? `Costo promedio actual: ${m.avgUnitCost} ${baseCurrency.value}`
    : undefined
})

const errors = computed(() => ({
  supplierId: form.supplierId ? '' : 'Seleccione el proveedor',
  exchangeRate:
    needsRate.value && (form.exchangeRate === '' || Number(form.exchangeRate) <= 0)
      ? `Indique el tipo de cambio (${baseCurrency.value} por 1 ${form.currency})`
      : '',
  materialId: form.materialId ? '' : 'Seleccione el material',
  quantity: form.quantity === '' || Number(form.quantity) <= 0 ? 'Cantidad mayor a 0' : '',
  unitPrice: form.unitPrice === '' || Number(form.unitPrice) < 0 ? 'Ingrese el precio' : '',
}))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

async function onSubmit() {
  touched.submitted = true
  if (Object.values(errors.value).some(Boolean) || !canWrite.value) return
  try {
    const order = await create.mutateAsync({
      supplierId: form.supplierId,
      currency: form.currency as CurrencyCode,
      exchangeRate: needsRate.value ? Number(form.exchangeRate) : null,
      igvEnabled: form.igvEnabled,
      expectedAt: form.expectedAt ? new Date(`${form.expectedAt}T12:00:00`).toISOString() : null,
      notes: form.notes.trim() || null,
      lines: [
        { materialId: form.materialId, quantityOrdered: Number(form.quantity), unitPrice: Number(form.unitPrice) },
      ],
    })
    open.value = false
    emit('created', order)
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" title="Nueva orden de compra" size="xl" persistent>
    <form v-if="open" :id="formId" class="space-y-5" novalidate @submit.prevent="onSubmit">
      <FormSectionCard title="Proveedor y moneda" subtitle="A quién se compra, en qué moneda y cuándo llega">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormSelect v-model="form.supplierId" class="md:col-span-6" label="Proveedor" required :options="supplierOptions" :error="err('supplierId')" help="Solo aparecen proveedores activos. Al elegirlo se propone su moneda habitual." />
          <FormSelect v-model="form.currency" class="md:col-span-2" label="Moneda" :options="currencyOptions" help="Moneda en la que el proveedor cotiza. Si no es la moneda base, se pide el tipo de cambio." />
          <FormInput
            v-if="needsRate"
            v-model="form.exchangeRate"
            class="md:col-span-2"
            type="number"
            min="0"
            step="0.0001"
            label="Tipo de cambio"
            required
            :hint="`${baseCurrency} por 1 ${form.currency}`"
            help="Cuánto vale 1 unidad de la moneda de la orden en moneda base (ej. 3.75 soles por dólar). Con él se calcula el costo al recibir."
            :error="err('exchangeRate')"
          />
          <FormInput v-model="form.expectedAt" type="date" label="Entrega esperada" help="Fecha en que el proveedor promete entregar. Es solo referencia; no cambia el estado de la orden." :class="needsRate ? 'md:col-span-2' : 'md:col-span-4'" />
          <FormCheckbox v-model="form.igvEnabled" class="md:col-span-6" label="La orden incluye IGV" help="Si está marcado, se suma el IGV de Configuración al subtotal. Desmárquelo si el proveedor no cobra IGV." />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Primera línea" subtitle="Podrás agregar más líneas en el detalle de la orden">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormSelect v-model="form.materialId" class="md:col-span-4" label="Material" required :options="materialOptions" :error="err('materialId')" />
          <FormInput v-model="form.quantity" class="md:col-span-2" type="number" min="0" step="0.0001" label="Cantidad" required :error="err('quantity')" />
          <FormInput
            v-model="form.unitPrice"
            class="md:col-span-2"
            type="number"
            min="0"
            step="0.01"
            :label="`Precio unitario (${form.currency || baseCurrency})`"
            help="Precio por unidad sin IGV. Al recibir, este precio (convertido a moneda base) actualiza el costo promedio del material."
            required
            :hint="unitPriceHint"
            :error="err('unitPrice')"
          />
        </div>
      </FormSectionCard>

      <FormTextarea v-model="form.notes" label="Notas" :rows="2" placeholder="Condiciones de entrega, contacto en almacén..." />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" @click="open = false">Cancelar</BaseButton>
        <BaseButton
          v-if="canWrite"
          type="submit"
          :form="formId"
          variant="primary"
          icon="lucide:save"
          :loading="create.isPending.value"
          loading-text="Creando..."
        >
          Crear borrador
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
