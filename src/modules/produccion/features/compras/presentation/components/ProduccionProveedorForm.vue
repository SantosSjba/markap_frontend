<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import { useCurrencyCatalog } from '@shared/presentation/composables/useCurrencyCatalog'
import type { CurrencyCode } from '@shared/utils/money'
import { useProduccionMoney } from '../../../../presentation/composables/useProduccionMoney'
import type { CreateSupplierPayload, ProduccionSupplierDetail } from '../../domain/purchases.types'
/**
 * ProduccionProveedorForm — datos de un proveedor, mismo diseño que ClienteForm de Alquileres.
 * `modal`: secciones apiladas (alta/edición en modal); `page`: secciones + lateral con notas y
 * acciones (pestaña «Datos» de la ficha; «Cancelar» descarta los cambios).
 */

const props = withDefaults(
  defineProps<{
    initial?: ProduccionSupplierDetail | null
    formId: string
    submitLabel?: string
    submitting?: boolean
    canWrite?: boolean
    /** `page`: botón propio de guardado; `modal`: el contenedor pone el botón con `form`. */
    variant?: 'page' | 'modal'
  }>(),
  { initial: null, submitLabel: 'Guardar', submitting: false, canWrite: true, variant: 'modal' },
)
const emit = defineEmits<{ submit: [payload: CreateSupplierPayload]; cancel: [] }>()

const { options: currencyOptions } = useCurrencyCatalog()
const { baseCurrency } = useProduccionMoney()

const form = reactive({
  companyName: '',
  ruc: '',
  contactName: '',
  phone: '',
  email: '',
  defaultCurrency: '' as string,
  paymentTermsDays: '' as number | '',
  notes: '',
  isActive: true,
})
const touched = reactive({ submitted: false })
const isModal = computed(() => props.variant === 'modal')
const statusOptions = [
  { value: 'active', label: 'Activo' },
  { value: 'inactive', label: 'Inactivo' },
]
const statusModel = computed({
  get: () => (form.isActive ? 'active' : 'inactive'),
  set: (v: string) => {
    form.isActive = v !== 'inactive'
  },
})
function onCancel() {
  fill()
  touched.submitted = false
  emit('cancel')
}

function fill() {
  const d = props.initial
  form.companyName = d?.companyName ?? ''
  form.ruc = d?.ruc ?? ''
  form.contactName = d?.contactName ?? ''
  form.phone = d?.phone ?? ''
  form.email = d?.email ?? ''
  form.defaultCurrency = d?.defaultCurrency ?? baseCurrency.value
  form.paymentTermsDays = d?.paymentTermsDays ?? ''
  form.notes = d?.notes ?? ''
  form.isActive = d?.isActive ?? true
}
watch(() => props.initial, fill, { immediate: true })

const errors = computed(() => ({
  companyName: form.companyName.trim() ? '' : 'Ingrese la razón social',
  ruc: form.ruc.trim() ? '' : 'Ingrese el RUC',
  email: !form.email.trim() || /^\S+@\S+\.\S+$/.test(form.email.trim()) ? '' : 'Email inválido',
  paymentTermsDays:
    form.paymentTermsDays === '' ||
    (Number.isInteger(Number(form.paymentTermsDays)) && Number(form.paymentTermsDays) >= 0)
      ? ''
      : 'Ingrese días enteros (0 o más)',
}))
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
const err = (k: keyof typeof errors.value) => (touched.submitted ? errors.value[k] : '')

function onSubmit() {
  touched.submitted = true
  if (hasErrors.value || !props.canWrite) return
  emit('submit', {
    companyName: form.companyName.trim(),
    ruc: form.ruc.trim(),
    contactName: form.contactName.trim() || null,
    phone: form.phone.trim() || null,
    email: form.email.trim() || null,
    defaultCurrency: (form.defaultCurrency || baseCurrency.value) as CurrencyCode,
    paymentTermsDays: form.paymentTermsDays === '' ? null : Number(form.paymentTermsDays),
    notes: form.notes.trim() || null,
    isActive: form.isActive,
  })
}
</script>

<template>
  <form
    :id="formId"
    :class="isModal ? 'space-y-5' : 'grid grid-cols-1 items-start gap-6 xl:grid-cols-3'"
    novalidate
    @submit.prevent="onSubmit"
  >
    <div :class="isModal ? 'space-y-5' : 'space-y-6 xl:col-span-2'">
      <FormSectionCard title="Identificación" subtitle="Razón social, RUC y estado">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-4">
          <FormInput v-model="form.companyName" class="md:col-span-2" label="Razón social" required placeholder="Maderas del Sur S.A.C." :error="err('companyName')" />
          <FormInput v-model="form.ruc" label="RUC" required inputmode="numeric" placeholder="20XXXXXXXXX" :error="err('ruc')" help="Número de 11 dígitos del proveedor. Aparece junto a su nombre al elegirlo en una orden de compra." />
          <FormSelect v-model="statusModel" :options="statusOptions" label="Estado" help="Un proveedor inactivo no aparece al crear órdenes de compra, pero conserva su historial." />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Contacto" subtitle="Persona y medios de contacto">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormInput v-model="form.contactName" label="Contacto" placeholder="Nombre del vendedor" />
          <FormInput v-model="form.phone" type="tel" label="Teléfono" placeholder="999 888 777" />
          <FormInput v-model="form.email" type="email" label="Email" placeholder="ventas@proveedor.com" :error="err('email')" />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Condiciones comerciales" subtitle="Moneda y plazo de pago habituales">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormSelect v-model="form.defaultCurrency" :options="currencyOptions" label="Moneda habitual" help="Moneda en que suele cotizar. Se propone sola al crear una orden de compra para este proveedor." />
          <FormInput
            v-model="form.paymentTermsDays"
            type="number"
            min="0"
            step="1"
            label="Plazo de pago (días)"
            help="Días de crédito que da el proveedor para pagar. Use 0 si se paga al contado. Es un dato de referencia."
            :error="err('paymentTermsDays')"
          />
        </div>
      </FormSectionCard>
    </div>

    <FormTextarea v-if="isModal" v-model="form.notes" label="Notas" :rows="3" placeholder="Condiciones, horarios de despacho, cuentas..." />

    <aside v-else class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard title="Notas" subtitle="Observaciones internas sobre el proveedor">
        <FormTextarea v-model="form.notes" :rows="5" placeholder="Condiciones, horarios de despacho, cuentas..." />
      </FormSectionCard>
      <div
        class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
      >
        <BaseButton
          v-if="canWrite"
          type="submit"
          variant="primary"
          icon="lucide:save"
          block
          :loading="submitting"
          loading-text="Guardando..."
        >
          {{ submitLabel }}
        </BaseButton>
        <BaseButton variant="outline" type="button" block @click="onCancel">
          Cancelar
        </BaseButton>
        <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los campos con <span class="text-error-500">*</span> son obligatorios
        </p>
      </div>
    </aside>
  </form>
</template>
