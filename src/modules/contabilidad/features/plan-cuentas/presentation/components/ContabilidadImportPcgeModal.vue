<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import FormCheckbox from '@shared/presentation/components/forms/FormCheckbox.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useContabilidadImportPcge, useContabilidadPcgeClasses } from '../composables/useContabilidadAccounts'
import { PLAN_CUENTAS_HELP } from '../labels'
import { chartVersionLabel } from '../../domain/account.types'
/** Importa clases del catálogo PCGE 2019 sin duplicar cuentas existentes. */

const open = defineModel<boolean>('open', { required: true })

const selectedClasses = ref<number[]>([1, 2, 3, 4, 5, 6, 7])
const { data: pcgeClassesData } = useContabilidadPcgeClasses()
const options = computed(() => pcgeClassesData.value?.classes ?? [])
const chartLabel = computed(() => chartVersionLabel(pcgeClassesData.value?.chartVersion))
const { mutate: importPcge, isPending } = useContabilidadImportPcge()

function toggle(cls: number) {
  const set = new Set(selectedClasses.value)
  if (set.has(cls)) set.delete(cls)
  else set.add(cls)
  selectedClasses.value = [...set].sort((a, b) => a - b)
}

function submit() {
  if (!selectedClasses.value.length) {
    void markapAlert.toast.warning('Seleccione al menos una clase')
    return
  }
  importPcge(selectedClasses.value.join(','), { onSuccess: () => (open.value = false) })
}
</script>

<template>
  <BaseModal v-model="open" title="Importar catálogo PCGE" size="md">
    <div class="mb-4 flex items-start gap-2 text-sm text-gray-500 dark:text-gray-400">
      <p>Elija las clases del {{ chartLabel }} a agregar. Las cuentas que ya existen no se modifican.</p>
      <HelpTooltip title="Importar PCGE" :text="PLAN_CUENTAS_HELP.importPcge" />
    </div>
    <div class="max-h-72 space-y-2 overflow-y-auto">
      <FormCheckbox
        v-for="opt in options"
        :key="opt.class"
        class="rounded-lg p-2 hover:bg-gray-50 dark:hover:bg-white/3"
        :model-value="selectedClasses.includes(opt.class)"
        :label="`Clase ${opt.class} · ${opt.label}`"
        :description="`${opt.accountCount.toLocaleString('es-PE')} cuentas en el catálogo`"
        @update:model-value="toggle(opt.class)"
      />
    </div>
    <template #footer>
      <div class="flex justify-end gap-3">
        <BaseButton variant="outline" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:download" :loading="isPending" @click="submit">
          Importar seleccionadas
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
