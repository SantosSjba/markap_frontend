<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ActionsDropdown, { type ActionItem } from '@shared/presentation/components/ui/ActionsDropdown.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import Badge from '@shared/presentation/components/ui/Badge.vue'
import {
  useContabilidadLegalEntities,
  useContabilidadSaveCompany,
  useContabilidadSaveLegalEntity,
} from '../composables/useContabilidadConfig'
import { isValidPeruvianRuc, normalizeRuc } from '../../domain/ruc-validator'
import type { ContabilidadCompanyProfileDTO } from '../../domain/config.types'
import type { ContabilidadLegalEntityDTO } from '../../../../domain/legal-entity.types'
import ContabilidadLegalEntityFormModal from './ContabilidadLegalEntityFormModal.vue'
/**
 * Empresa: datos fiscales (RUC con dígito verificador, domicilio, ubigeo) y
 * entidades legales registradas. Aside fijo con las entidades y el botón Guardar.
 */

const props = defineProps<{
  company: ContabilidadCompanyProfileDTO
  canWrite: boolean
}>()

/** Empresas (RUC), incluidas las inactivas: alta, edición, principal y activación. */
const { data: legalEntitiesData, isLoading: loadingEntities } = useContabilidadLegalEntities()
const legalEntities = computed(() => legalEntitiesData.value ?? [])
const entityModalOpen = ref(false)
const entityTarget = ref<ContabilidadLegalEntityDTO | null>(null)
const saveEntity = useContabilidadSaveLegalEntity()

function openEntity(entity: ContabilidadLegalEntityDTO | null) {
  entityTarget.value = entity
  entityModalOpen.value = true
}

function entityActions(entity: ContabilidadLegalEntityDTO): ActionItem[] {
  const items: ActionItem[] = [{ label: 'Editar', icon: 'lucide:pencil', onClick: () => openEntity(entity) }]
  if (!entity.isDefault && entity.isActive) {
    items.push({
      label: 'Marcar como principal',
      icon: 'lucide:star',
      onClick: () => saveEntity.mutate({ id: entity.id, body: { isDefault: true } }),
    })
  }
  if (!entity.isDefault) {
    items.push({
      label: entity.isActive ? 'Desactivar' : 'Activar',
      icon: entity.isActive ? 'lucide:circle-off' : 'lucide:circle-check',
      danger: entity.isActive,
      separator: true,
      onClick: () => saveEntity.mutate({ id: entity.id, body: { isActive: !entity.isActive } }),
    })
  }
  return items
}

const { mutate: saveCompany, isPending: saving } = useContabilidadSaveCompany()

const draft = ref({
  ruc: '',
  legalName: '',
  tradeName: '',
  fiscalAddress: '',
  district: '',
  province: '',
  department: '',
  ubigeoCode: '',
})
const errors = ref<{ ruc?: string; legalName?: string; ubigeoCode?: string }>({})

watch(
  () => props.company,
  (c) => {
    if (!c) return
    draft.value = {
      ruc: c.ruc ?? '',
      legalName: c.legalName ?? '',
      tradeName: c.tradeName ?? '',
      fiscalAddress: c.fiscalAddress ?? '',
      district: c.district ?? '',
      province: c.province ?? '',
      department: c.department ?? '',
      ubigeoCode: c.ubigeoCode ?? '',
    }
    errors.value = {}
  },
  { immediate: true },
)

function validateRuc(): boolean {
  const ruc = normalizeRuc(draft.value.ruc)
  if (!ruc) {
    errors.value.ruc = 'El RUC es obligatorio.'
    return false
  }
  if (ruc.length !== 11) {
    errors.value.ruc = 'El RUC debe tener 11 dígitos.'
    return false
  }
  if (!isValidPeruvianRuc(ruc)) {
    errors.value.ruc = 'RUC inválido: revise el número y el dígito verificador.'
    return false
  }
  errors.value.ruc = undefined
  draft.value.ruc = ruc
  return true
}

function validateUbigeo(): boolean {
  const ubigeo = draft.value.ubigeoCode.trim()
  if (ubigeo && !/^\d{6}$/.test(ubigeo)) {
    errors.value.ubigeoCode = 'El ubigeo debe tener 6 dígitos.'
    return false
  }
  errors.value.ubigeoCode = undefined
  return true
}

function validate(): boolean {
  const rucOk = validateRuc()
  const ubigeoOk = validateUbigeo()
  errors.value.legalName = draft.value.legalName.trim() ? undefined : 'La razón social es obligatoria.'
  return rucOk && ubigeoOk && !errors.value.legalName
}

function submit() {
  if (!validate()) return
  saveCompany({
    ruc: draft.value.ruc,
    legalName: draft.value.legalName.trim(),
    tradeName: draft.value.tradeName.trim() || null,
    fiscalAddress: draft.value.fiscalAddress.trim(),
    district: draft.value.district.trim(),
    province: draft.value.province.trim(),
    department: draft.value.department.trim(),
    ubigeoCode: draft.value.ubigeoCode.trim(),
  })
}
</script>

<template>
  <form class="grid grid-cols-1 items-start gap-6 xl:grid-cols-3" novalidate @submit.prevent="submit">
    <div class="space-y-6 xl:col-span-2">
      <FormSectionCard
        title="Identificación tributaria"
        subtitle="Como figura en la ficha RUC de SUNAT"
        help="Estos datos salen en los comprobantes electrónicos, en los libros (PLE / SIRE) y en la cabecera de los reportes."
      >
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="draft.ruc"
            class="md:col-span-2"
            label="RUC"
            help="11 dígitos. Empresas empiezan con 20; personas con negocio, con 10. El último dígito es verificador: se valida automáticamente."
            maxlength="11"
            inputmode="numeric"
            placeholder="20123456789"
            :error="errors.ruc"
            :disabled="!canWrite"
            required
            @blur="validateRuc"
          />
          <FormInput
            v-model="draft.legalName"
            class="md:col-span-4"
            label="Razón social"
            placeholder="EMPRESA S.A.C."
            :error="errors.legalName"
            :disabled="!canWrite"
            required
          />
          <FormInput
            v-model="draft.tradeName"
            class="md:col-span-6"
            label="Nombre comercial"
            help="Opcional. Es el nombre con el que se conoce a la empresa; si lo llena, aparece en el comprobante junto a la razón social."
            placeholder="MARKAP"
            :disabled="!canWrite"
          />
        </div>
      </FormSectionCard>

      <FormSectionCard title="Domicilio fiscal" subtitle="Dirección registrada en SUNAT">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-6">
          <FormInput
            v-model="draft.fiscalAddress"
            class="md:col-span-6"
            label="Dirección"
            placeholder="Av. Ejemplo 123, Urb. Demo"
            :disabled="!canWrite"
          />
          <FormInput v-model="draft.department" class="md:col-span-2" label="Departamento" placeholder="Lima" :disabled="!canWrite" />
          <FormInput v-model="draft.province" class="md:col-span-2" label="Provincia" placeholder="Lima" :disabled="!canWrite" />
          <FormInput v-model="draft.district" class="md:col-span-2" label="Distrito" placeholder="Miraflores" :disabled="!canWrite" />
          <FormInput
            v-model="draft.ubigeoCode"
            class="md:col-span-2"
            label="Ubigeo"
            help="Código INEI de 6 dígitos del distrito (ej. Miraflores, Lima = 150122). Se informa en el comprobante electrónico."
            maxlength="6"
            inputmode="numeric"
            placeholder="150122"
            :error="errors.ubigeoCode"
            :disabled="!canWrite"
            @blur="validateUbigeo"
          />
        </div>
      </FormSectionCard>
    </div>

    <aside class="space-y-6 xl:sticky xl:top-24">
      <FormSectionCard
        title="Entidades legales"
        subtitle="Empresas (RUC) que lleva este sistema"
        help="Cada entidad legal tiene sus propios periodos, asientos y libros. La activa se elige en la barra superior o en la pestaña «Contexto contable»."
      >
        <template v-if="canWrite" #actions>
          <BaseButton type="button" variant="outline" size="sm" icon="lucide:plus" @click="openEntity(null)">Agregar</BaseButton>
        </template>
        <p v-if="loadingEntities" class="text-sm text-gray-500 dark:text-gray-400">Cargando empresas…</p>
        <ul v-else-if="legalEntities.length" class="space-y-3">
          <li
            v-for="entity in legalEntities"
            :key="entity.id"
            class="rounded-lg border border-gray-200 p-3 dark:border-gray-800"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-gray-800 dark:text-white/90">{{ entity.legalName }}</p>
                <p class="font-mono text-theme-xs text-gray-500 dark:text-gray-400">RUC {{ entity.ruc }} · {{ entity.code }}</p>
                <p v-if="entity.fiscalAddress" class="truncate text-theme-xs text-gray-500 dark:text-gray-400">
                  {{ entity.fiscalAddress }}<template v-if="entity.district">, {{ entity.district }}</template>
                </p>
              </div>
              <div class="flex shrink-0 items-start gap-1">
                <div class="flex flex-col items-end gap-1">
                  <Badge v-if="entity.isDefault" variant="primary">Principal</Badge>
                  <Badge v-if="!entity.isActive" variant="neutral">Inactiva</Badge>
                </div>
                <ActionsDropdown v-if="canWrite" :items="entityActions(entity)" />
              </div>
            </div>
            <p
              v-if="entity.ruc && !isValidPeruvianRuc(entity.ruc)"
              class="mt-2 text-theme-xs text-error-500"
            >
              El RUC no pasa la validación del dígito verificador.
            </p>
          </li>
        </ul>
        <p v-else class="text-sm text-gray-500 dark:text-gray-400">No hay entidades legales registradas.</p>
      </FormSectionCard>

      <div
        v-if="canWrite"
        class="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/3"
      >
        <BaseButton type="submit" variant="primary" icon="lucide:save" block :loading="saving" loading-text="Guardando...">
          Guardar empresa
        </BaseButton>
        <p class="text-center text-theme-xs text-gray-400 dark:text-gray-500">
          Los campos con <span class="text-error-500">*</span> son obligatorios
        </p>
      </div>
    </aside>
  </form>
  <ContabilidadLegalEntityFormModal v-model:open="entityModalOpen" :initial="entityTarget" />
</template>
