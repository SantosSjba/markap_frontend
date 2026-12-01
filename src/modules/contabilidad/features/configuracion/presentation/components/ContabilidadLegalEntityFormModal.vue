<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import {
  LEGAL_ENTITY_CODE_PATTERN,
  type ContabilidadLegalEntityDTO,
} from '../../../../domain/legal-entity.types'
import { isValidPeruvianRuc, normalizeRuc } from '../../domain/ruc-validator'
import { useContabilidadSaveLegalEntity } from '../composables/useContabilidadConfig'
/** Alta / edición de una empresa (RUC) del módulo contable. */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ initial?: ContabilidadLegalEntityDTO | null }>(), { initial: null })

const formId = `contabilidad-empresa-${useId()}`
const isEdit = computed(() => !!props.initial)
const save = useContabilidadSaveLegalEntity()

const form = reactive({
  code: '',
  ruc: '',
  legalName: '',
  tradeName: '',
  fiscalAddress: '',
  department: '',
  province: '',
  district: '',
  ubigeoCode: '',
  isDefault: false,
  isActive: true,
})
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  const i = props.initial
  Object.assign(form, {
    code: i?.code ?? '',
    ruc: i?.ruc ?? '',
    legalName: i?.legalName ?? '',
    tradeName: i?.tradeName ?? '',
    fiscalAddress: i?.fiscalAddress ?? '',
    department: i?.department ?? '',
    province: i?.province ?? '',
    district: i?.district ?? '',
    ubigeoCode: i?.ubigeoCode ?? '',
    isDefault: i?.isDefault ?? false,
    isActive: i?.isActive ?? true,
  })
  submitted.value = false
})

const errors = computed(() => {
  const ruc = normalizeRuc(form.ruc)
  return {
    code: LEGAL_ENTITY_CODE_PATTERN.test(form.code.trim().toUpperCase())
      ? ''
      : 'De 2 a 12 caracteres: letras, números, guion o guion bajo.',
    ruc: !ruc
      ? 'El RUC es obligatorio.'
      : ruc.length !== 11
        ? 'El RUC debe tener 11 dígitos.'
        : isValidPeruvianRuc(ruc)
          ? ''
          : 'RUC inválido: revise el número y el dígito verificador.',
    legalName: form.legalName.trim() ? '' : 'La razón social es obligatoria.',
    ubigeoCode: !form.ubigeoCode.trim() || /^\d{6}$/.test(form.ubigeoCode.trim()) ? '' : 'El ubigeo debe tener 6 dígitos.',
    isActive:
      !form.isActive && form.isDefault ? 'La empresa principal no puede quedar inactiva.' : '',
  }
})
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const body = {
    code: form.code.trim().toUpperCase(),
    ruc: normalizeRuc(form.ruc),
    legalName: form.legalName.trim(),
    tradeName: form.tradeName.trim() || null,
    fiscalAddress: form.fiscalAddress.trim(),
    department: form.department.trim(),
    province: form.province.trim(),
    district: form.district.trim(),
    ubigeoCode: form.ubigeoCode.trim(),
    isDefault: form.isDefault,
  }
  try {
    if (props.initial) await save.mutateAsync({ id: props.initial.id, body: { ...body, isActive: form.isActive } })
    else await save.mutateAsync({ body })
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="isEdit ? 'Editar empresa' : 'Nueva empresa'" size="lg" :persistent="save.isPending.value">
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <FormSectionCard title="Identificación" subtitle="Como figura en la ficha RUC de SUNAT">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <FormInput
            v-model="form.ruc"
            class="sm:col-span-3"
            label="RUC"
            help="11 dígitos; el último es verificador y se valida automáticamente."
            maxlength="11"
            inputmode="numeric"
            placeholder="20123456789"
            required
            :error="err('ruc')"
          />
          <FormInput
            v-model="form.code"
            class="sm:col-span-3"
            label="Código interno"
            help="Nombre corto para reconocerla en listas y reportes. Ej.: MAIN, HOLDING."
            maxlength="12"
            placeholder="MAIN"
            required
            :error="err('code')"
          />
          <FormInput v-model="form.legalName" class="sm:col-span-6" label="Razón social" placeholder="EMPRESA S.A.C." required :error="err('legalName')" />
          <FormInput v-model="form.tradeName" class="sm:col-span-6" label="Nombre comercial" placeholder="Opcional" />
        </div>
      </FormSectionCard>
      <FormSectionCard title="Domicilio fiscal">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-6">
          <FormInput v-model="form.fiscalAddress" class="sm:col-span-6" label="Dirección" placeholder="Av. Ejemplo 123" />
          <FormInput v-model="form.department" class="sm:col-span-2" label="Departamento" placeholder="Lima" />
          <FormInput v-model="form.province" class="sm:col-span-2" label="Provincia" placeholder="Lima" />
          <FormInput v-model="form.district" class="sm:col-span-2" label="Distrito" placeholder="Miraflores" />
          <FormInput
            v-model="form.ubigeoCode"
            class="sm:col-span-2"
            label="Ubigeo"
            help="Código INEI de 6 dígitos del distrito (Miraflores, Lima = 150122)."
            maxlength="6"
            inputmode="numeric"
            placeholder="150122"
            :error="err('ubigeoCode')"
          />
        </div>
      </FormSectionCard>
      <div class="space-y-3">
        <FormCheckbox
          v-model="form.isDefault"
          label="Empresa principal"
          help="Es la que se abre por defecto. Solo puede haber una: al marcarla se desmarca la anterior."
          :disabled="isEdit && initial?.isDefault"
        />
        <FormCheckbox
          v-if="isEdit"
          v-model="form.isActive"
          label="Activa"
          help="Las empresas inactivas no aparecen en la barra de contexto. Sus libros y asientos se conservan."
        />
        <p v-if="err('isActive')" class="text-theme-xs text-error-500">{{ err('isActive') }}</p>
      </div>
    </form>
    <template #footer>
      <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" type="button" :disabled="save.isPending.value" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="save.isPending.value">
          {{ isEdit ? 'Guardar' : 'Registrar empresa' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
