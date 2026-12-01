<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSectionCard from '@shared/presentation/components/forms/FormSectionCard.vue'
import HelpTooltip, { type HelpTooltipItem } from '@shared/presentation/components/ui/HelpTooltip.vue'
import { Switch } from '@shared/presentation/ui/switch'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'

/**
 * Editor en línea de un catálogo configurable: agregar, quitar (solo filas nuevas sin guardar; las guardadas solo se desactivan),
 * reordenar, activar/desactivar y guardar de una sola vez. Los códigos de filas ya guardadas no se editan.
 */
interface CatalogRow {
  id?: string
  code?: string
  stageKey?: string
  label: string
  sortOrder: number
  isActive: boolean
  appliesWaste?: boolean
}

const props = withDefaults(
  defineProps<{
    title: string
    subtitle: string
    icon: string
    rows: CatalogRow[]
    keyField?: 'code' | 'stageKey'
    /** Permite agregar y quitar filas (las etapas son fijas). */
    editableList?: boolean
    showWaste?: boolean
    canWrite: boolean
    saving: boolean
    addLabel?: string
    keyPlaceholder?: string
    labelPlaceholder?: string
    emptyLabel?: string
    /** Ayuda «?» junto al título (términos del catálogo). */
    helpItems?: HelpTooltipItem[]
  }>(),
  {
    keyField: 'code',
    editableList: true,
    showWaste: false,
    addLabel: 'Agregar',
    keyPlaceholder: 'codigo',
    labelPlaceholder: 'Etiqueta visible',
    emptyLabel: 'Debe incluir al menos un registro',
    helpItems: () => [],
  },
)
const emit = defineEmits<{ save: [rows: CatalogRow[]] }>()

function normalize(list: CatalogRow[]): CatalogRow[] {
  return list.map((r, i) => {
    const out: CatalogRow = {
      code: undefined,
      label: (r.label ?? '').trim(),
      sortOrder: i,
      isActive: !!r.isActive,
    }
    if (props.keyField === 'stageKey') out.stageKey = r.stageKey
    else out.code = (r.code ?? '').trim()
    if (r.id) out.id = r.id
    if (props.showWaste) out.appliesWaste = !!r.appliesWaste
    return JSON.parse(JSON.stringify(out)) as CatalogRow
  })
}

const draft = ref<CatalogRow[]>([])
watch(
  () => props.rows,
  (rows) => {
    draft.value = [...(rows ?? [])]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => ({ ...r }))
  },
  { immediate: true, deep: true },
)

const dirty = computed(
  () => JSON.stringify(normalize(draft.value)) !== JSON.stringify(normalize(props.rows ?? [])),
)

function move(idx: number, dir: -1 | 1) {
  const j = idx + dir
  if (j < 0 || j >= draft.value.length) return
  const next = [...draft.value]
  ;[next[idx], next[j]] = [next[j]!, next[idx]!]
  draft.value = next
}
function remove(idx: number) {
  draft.value = draft.value.filter((_, i) => i !== idx)
}
function add() {
  draft.value = [
    ...draft.value,
    {
      code: '',
      label: '',
      sortOrder: draft.value.length,
      isActive: true,
      ...(props.showWaste ? { appliesWaste: false } : {}),
    },
  ]
}

function keyOf(r: CatalogRow) {
  return ((props.keyField === 'stageKey' ? r.stageKey : r.code) ?? '').trim()
}

function submit() {
  if (!draft.value.length) {
    void markapAlert.toast.warning(props.emptyLabel)
    return
  }
  if (draft.value.some((r) => !keyOf(r) || !r.label.trim())) {
    void markapAlert.toast.warning('Complete código y etiqueta en todas las filas')
    return
  }
  const keys = draft.value.map((r) => keyOf(r).toLowerCase())
  if (new Set(keys).size !== keys.length) {
    void markapAlert.toast.warning('Hay códigos repetidos')
    return
  }
  emit('save', normalize(draft.value))
}
</script>

<template>
  <FormSectionCard :title="title" :subtitle="subtitle" :icon="icon" show-icon :help-items="helpItems">
    <template v-if="canWrite && editableList" #actions>
      <BaseButton variant="outline" size="sm" icon="lucide:plus" @click="add">{{ addLabel }}</BaseButton>
    </template>

    <ul v-if="draft.length" class="divide-y divide-gray-100 dark:divide-gray-800">
      <li
        v-for="(row, idx) in draft"
        :key="row.id ?? row.stageKey ?? `new-${idx}`"
        class="flex flex-wrap items-center gap-2 py-2.5 sm:flex-nowrap sm:gap-3"
      >
        <span class="hidden size-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-theme-xs font-semibold text-gray-600 sm:flex dark:bg-gray-800 dark:text-gray-300">
          {{ idx + 1 }}
        </span>
        <div class="w-full sm:w-40 sm:shrink-0">
          <p
            v-if="row.id || keyField === 'stageKey'"
            class="truncate font-mono text-theme-xs text-gray-500 dark:text-gray-400"
          >
            {{ keyOf(row) }}
          </p>
          <FormInput
            v-else
            v-model="row.code"
            size="sm"
            :placeholder="keyPlaceholder"
            input-class="font-mono"
            :disabled="!canWrite"
          />
        </div>
        <FormInput
          v-model="row.label"
          size="sm"
          :placeholder="labelPlaceholder"
          :disabled="!canWrite"
          class="min-w-0 flex-1 basis-full sm:basis-0"
        />
        <label v-if="showWaste" class="flex shrink-0 items-center gap-2 text-theme-xs text-gray-500 dark:text-gray-400">
          <Switch
            :model-value="!!row.appliesWaste"
            :disabled="!canWrite"
            aria-label="Aplica desperdicio"
            @update:model-value="(v: boolean) => (row.appliesWaste = v)"
          />
          Desperdicio
          <HelpTooltip
            v-if="idx === 0"
            title="Aplica desperdicio"
            text="Si está activo, al costear un mueble se suma el % de desperdicio de «Valores por defecto» a los materiales de esta categoría."
            :size="13"
            width="w-64"
          />
        </label>
        <label class="flex shrink-0 items-center gap-2 text-theme-xs text-gray-500 dark:text-gray-400">
          <Switch
            :model-value="row.isActive"
            :disabled="!canWrite || keyField === 'stageKey'"
            :aria-label="row.isActive ? `Desactivar ${row.label}` : `Activar ${row.label}`"
            @update:model-value="(v: boolean) => (row.isActive = v)"
          />
          Activo
        </label>
        <div v-if="canWrite" class="ml-auto flex shrink-0 items-center">
          <BaseButton variant="ghost" size="sm" icon="lucide:arrow-up" aria-label="Subir" :disabled="idx === 0" @click="move(idx, -1)" />
          <BaseButton variant="ghost" size="sm" icon="lucide:arrow-down" aria-label="Bajar" :disabled="idx === draft.length - 1" @click="move(idx, 1)" />
          <BaseButton v-if="editableList && !row.id" variant="ghost" size="sm" icon="lucide:trash-2" :aria-label="`Quitar ${row.label || 'fila'}`" @click="remove(idx)" />
        </div>
      </li>
    </ul>
    <p v-else class="text-sm text-gray-400 dark:text-gray-500">Sin registros.</p>

    <div v-if="canWrite" class="mt-5 flex justify-end">
      <BaseButton variant="primary" icon="lucide:save" class="w-full sm:w-auto" :disabled="!dirty" :loading="saving" @click="submit">
        Guardar cambios
      </BaseButton>
    </div>
  </FormSectionCard>
</template>
