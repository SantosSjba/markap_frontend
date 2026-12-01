<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import { useMovementAccountOptions } from '../../../../presentation/composables/useMovementAccountOptions'
import type { ContabilidadCashBoxDTO } from '../../domain/treasury.types'
import { useContabilidadCreateCashBox, useContabilidadUpdateCashBox } from '../composables/useContabilidadTreasury'
/** Alta / edición de caja (efectivo en soles). */

const open = defineModel<boolean>('open', { required: true })
const props = withDefaults(defineProps<{ initial?: ContabilidadCashBoxDTO | null }>(), { initial: null })

const formId = `contabilidad-caja-${useId()}`
const isEdit = computed(() => !!props.initial)
const create = useContabilidadCreateCashBox()
const update = useContabilidadUpdateCashBox()
const saving = computed(() => create.isPending.value || update.isPending.value)
const { options: ledgerOptions, isLoading: loadingLedger } = useMovementAccountOptions(['101'])

const form = reactive({ code: '', name: '', accountId: '', isActive: true })
const submitted = ref(false)
watch(open, (isOpen) => {
  if (!isOpen) return
  const i = props.initial
  Object.assign(form, { code: i?.code ?? '', name: i?.name ?? '', accountId: i?.accountId ?? '', isActive: i?.isActive ?? true })
  submitted.value = false
})
const errors = computed(() => ({
  code: form.code.trim() ? '' : 'Indique un código corto.',
  name: form.name.trim() ? '' : 'Indique el nombre.',
  accountId: form.accountId ? '' : 'Seleccione la cuenta contable.',
}))
const err = (k: keyof typeof errors.value) => (submitted.value ? errors.value[k] : '')

async function submit() {
  submitted.value = true
  if (Object.values(errors.value).some(Boolean)) return
  const body = { code: form.code.trim(), name: form.name.trim(), accountId: form.accountId }
  try {
    if (props.initial) await update.mutateAsync({ id: props.initial.id, body: { ...body, isActive: form.isActive } })
    else await create.mutateAsync(body)
    open.value = false
  } catch {
    void 0
  }
}
</script>

<template>
  <BaseModal v-model="open" :title="isEdit ? 'Editar caja' : 'Nueva caja'" size="md" :persistent="saving">
    <form :id="formId" class="grid grid-cols-1 gap-4 sm:grid-cols-2" novalidate @submit.prevent="submit">
      <FormInput v-model="form.code" label="Código" help="Identificador corto. Ej.: CAJA-02." maxlength="20" required :error="err('code')" />
      <FormInput v-model="form.name" label="Nombre" placeholder="Caja chica tienda" required :error="err('name')" />
      <FormSelect
        v-model="form.accountId"
        class="sm:col-span-2"
        :options="ledgerOptions"
        :loading="loadingLedger"
        label="Cuenta contable"
        help="Cuenta de caja del plan contable (elemento 10) donde se registra el efectivo de esta caja."
        :error="err('accountId')"
      />
      <FormCheckbox
        v-if="isEdit"
        v-model="form.isActive"
        class="sm:col-span-2"
        label="Activa"
        help="Las cajas inactivas no aparecen al registrar cobros, pagos ni movimientos."
      />
    </form>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" type="button" :disabled="saving" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" type="submit" :form="formId" icon="lucide:save" :loading="saving">{{ isEdit ? 'Guardar' : 'Crear caja' }}</BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
