<script setup lang="ts">
import HelpTooltip from '../ui/HelpTooltip.vue'
import { useId } from 'vue'
import { Checkbox } from '../../ui/checkbox'
/**
 * FormCheckbox — `Checkbox` de TailAdmin con etiqueta y descripción.
 */

interface Props {
  modelValue: boolean
  label?: string
  /** Ayuda breve junto a la etiqueta: ícono «?» que explica el campo (hover, foco o toque). */
  help?: string
  description?: string
  disabled?: boolean
  id?: string
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  change: [value: boolean]
}>()

const inputId = props.id || `checkbox-${useId()}`

const handleChange = (value: boolean | 'indeterminate') => {
  const checked = value === true
  emit('update:modelValue', checked)
  emit('change', checked)
}
</script>

<template>
  <div class="flex items-start gap-3">
    <Checkbox
      :id="inputId"
      :model-value="modelValue"
      :disabled="disabled"
      class="mt-0.5"
      @update:model-value="handleChange"
    />

    <div v-if="label || description" class="flex flex-col gap-0.5">
      <div class="flex items-center gap-1.5">
      <label
        :for="inputId"
        class="text-sm font-medium"
        :class="
          disabled
            ? 'cursor-not-allowed text-gray-400 dark:text-gray-500'
            : 'cursor-pointer text-gray-700 dark:text-gray-300'
        "
      >
        {{ label }}
      </label>
      <HelpTooltip v-if="help && label" :title="label" :text="help" :size="14" width="w-72" align="start" />
      </div>
      <p v-if="description" class="text-sm text-gray-500 dark:text-gray-400">
        {{ description }}
      </p>
    </div>
  </div>
</template>
