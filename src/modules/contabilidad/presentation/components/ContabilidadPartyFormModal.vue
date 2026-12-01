<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import {
  IDENTITY_DOC_TYPE,
  IDENTITY_DOC_TYPE_OPTIONS,
  identityDocumentMaxLength,
  identityDocumentViolation,
} from '../../domain/document-rules'
/**
 * Alta / edición de cliente o proveedor contable: documento de identidad (tabla 2) con
 * validación del RUC (dígito verificador), razón social y contacto. Al editar, el
 * documento queda fijo (el backend no lo cambia). Proveedores: país y no domiciliado.
 */

export interface PartyFormValue {
  id?: string
  identityDocType: string
  documentNumber: string
  businessName: string
  tradeName: string | null
  address: string | null
  email: string | null
  phone: string | null
  isActive?: boolean
  countryCode?: string
  isNonDomiciled?: boolean
}

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(
  defineProps<{
    kind: 'customer' | 'supplier'
    initial?: PartyFormValue | null
    saving?: boolean
    countryOptions?: { value: string; label: string }[]
    /** Tipos permitidos (p. ej. solo RUC al crear desde una factura). */
    allowedDocTypes?: string[]
  }>(),
  { initial: null, saving: false, countryOptions: () => [], allowedDocTypes: undefined },
)
const emit = defineEmits<{ submit: [value: PartyFormValue] }>()

const formId = `contabilidad-party-${useId()}`
const isEdit = computed(() => !!props.initial?.id)
const noun = computed(() => (props.kind === 'customer' ? 'cliente' : 'proveedor'))

const form = reactive({
  identityDocType: IDENTITY_DOC_TYPE.RUC as string,
  documentNumber: '',
  businessName: '',
  tradeName: '',
  address: '',
  email: '',
  phone: '',
  isActive: true,
  countryCode: 'PE',
  isNonDomiciled: false,
})
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  const i = props.initial
  form.identityDocType = i?.identityDocType ?? props.allowedDocTypes?.[0] ?? IDENTITY_DOC_TYPE.RUC
  form.documentNumber = i?.documentNumber ?? ''
  form.businessName = i?.businessName ?? ''
  form.tradeName = i?.tradeName ?? ''
  form.address = i?.address ?? ''
  form.email = i?.email ?? ''
  form.phone = i?.phone ?? ''
  form.isActive = i?.isActive ?? true
  form.countryCode = i?.countryCode ?? 'PE'
  form.isNonDomiciled = i?.isNonDomiciled ?? false
  submitted.value = false
})

const docTypeOptions = computed(() =>
  props.allowedDocTypes
    ? IDENTITY_DOC_TYPE_OPTIONS.filter((o) => props.allowedDocTypes!.includes(o.value))
    : IDENTITY_DOC_TYPE_OPTIONS,
)

watch(
  () => form.isNonDomiciled,
  (nonDomiciled) => {
    if (nonDomiciled && !isEdit.value) form.identityDocType = IDENTITY_DOC_TYPE.OTHER
  },
)

const errors = computed(() => ({
  documentNumber: isEdit.value ? null : identityDocumentViolation(form.identityDocType, form.documentNumber),
  businessName: form.businessName.trim() ? null : 'Ingrese la razón social o nombre.',
  email: form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? 'Correo no válido.' : null,
}))
const err = (k: keyof typeof errors.value) =>
  submitted.value || (k === 'documentNumber' && form.documentNumber.length >= identityDocumentMaxLength(form.identityDocType))
    ? (errors.value[k] ?? '')
    : ''

const numberHelp = computed(() =>
  form.identityDocType === IDENTITY_DOC_TYPE.RUC
    ? 'RUC de 11 dígitos (empieza en 10, 15, 16, 17 o 20). Se valida el dígito verificador de SUNAT.'
    : form.identityDocType === IDENTITY_DOC_TYPE.DNI
      ? 'DNI de 8 dígitos.'
      : 'Número tal como figura en el documento, sin espacios.',
)

function onNumberInput(value: string | number | null) {
  const raw = String(value ?? '')
  const digitsOnly = form.identityDocType === IDENTITY_DOC_TYPE.RUC || form.identityDocType === IDENTITY_DOC_TYPE.DNI
  form.documentNumber = digitsOnly ? raw.replace(/\D/g, '') : raw.replace(/\s/g, '').toUpperCase()
}

function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const blank = (s: string) => s.trim() || null
  emit('submit', {
    id: props.initial?.id,
    identityDocType: form.identityDocType,
    documentNumber: form.documentNumber.trim(),
    businessName: form.businessName.trim(),
    tradeName: blank(form.tradeName),
    address: blank(form.address),
    email: blank(form.email),
    phone: blank(form.phone),
    isActive: form.isActive,
    ...(props.kind === 'supplier' ? { countryCode: form.countryCode, isNonDomiciled: form.isNonDomiciled } : {}),
  })
}
</script>

<template>
  <BaseModal v-model="open" :title="isEdit ? `Editar ${noun}` : `Nuevo ${noun}`" size="lg" :persistent="saving">
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <FormSectionCard
        title="Identificación"
        subtitle="Documento con el que figura en los comprobantes"
        help="Tipo de documento según la tabla 2 de SUNAT. Las facturas solo se emiten a clientes con RUC; las boletas aceptan DNI, carné, pasaporte u otros."
      >
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect
            v-model="form.identityDocType"
            :options="docTypeOptions"
            label="Tipo de documento"
            help="RUC para empresas y personas con negocio; DNI, carné de extranjería o pasaporte para personas; «Otros» para no domiciliados o sin documento."
            :disabled="isEdit"
          />
          <FormInput
            :model-value="form.documentNumber"
            class="sm:col-span-2"
            label="Número"
            :help="numberHelp"
            :maxlength="identityDocumentMaxLength(form.identityDocType)"
            :inputmode="form.identityDocType === '6' || form.identityDocType === '1' ? 'numeric' : 'text'"
            input-class="font-mono whitespace-nowrap"
            required
            :disabled="isEdit"
            :hint="isEdit ? 'El documento no se puede cambiar; registre otro ' + noun + ' si es distinto.' : undefined"
            :error="err('documentNumber')"
            @update:model-value="onNumberInput"
          />
          <FormInput
            v-model="form.businessName"
            class="sm:col-span-3"
            :label="kind === 'customer' ? 'Razón social o nombre completo' : 'Razón social'"
            required
            :error="err('businessName')"
          />
          <FormInput v-model="form.tradeName" class="sm:col-span-3" label="Nombre comercial" help="Opcional. Cómo se le conoce; sirve para buscarlo." />
        </div>
      </FormSectionCard>

      <FormSectionCard v-if="kind === 'supplier'" title="Origen" subtitle="País y domicilio fiscal">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormSelect
            v-model="form.countryCode"
            :options="countryOptions"
            label="País"
            help="País de residencia del proveedor. Afecta el registro de compras (no domiciliados van en su propio formato)."
          />
          <FormCheckbox
            v-model="form.isNonDomiciled"
            label="No domiciliado"
            help="Proveedor sin domicilio en el Perú (servicios del exterior). Se registra en el formato de no domiciliados y su documento es «Otros»."
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Contacto" subtitle="Opcional">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput v-model="form.address" class="sm:col-span-2" label="Dirección fiscal" />
          <FormInput v-model="form.email" type="email" label="Correo" help="Para enviar comprobantes electrónicos." :error="err('email')" />
          <FormInput v-model="form.phone" type="tel" label="Teléfono" />
          <FormCheckbox
            v-if="isEdit"
            v-model="form.isActive"
            class="sm:col-span-2"
            label="Activo"
            :help="`Los ${noun}s inactivos no aparecen al registrar comprobantes; su historial se conserva.`"
          />
        </div>
      </FormSectionCard>
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="saving" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="saving">
          {{ isEdit ? 'Guardar' : `Registrar ${noun}` }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
