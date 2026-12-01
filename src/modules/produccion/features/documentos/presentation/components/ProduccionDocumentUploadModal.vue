<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseModal from '@shared/presentation/components/ui/BaseModal.vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import IconButton from '@shared/presentation/components/ui/IconButton.vue'
import FileDropzone from '@shared/presentation/components/forms/FileDropzone.vue'
import FormCombobox from '@shared/presentation/components/forms/FormCombobox.vue'
import FormInput from '@shared/presentation/components/forms/FormInput.vue'
import FormSelect from '@shared/presentation/components/forms/FormSelect.vue'
import FormTextarea from '@shared/presentation/components/forms/FormTextarea.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { formatFileSize } from '@shared/utils/formatters'
import {
  ENTITY_KIND_LABELS,
  useProduccionEntityOptions,
  type ProduccionEntityKind,
} from '../../../../presentation/composables/useProduccionEntityOptions'
import {
  DOCUMENT_LINK_FIELD,
  type DocumentLinkField,
  type ProduccionDocumentFixedLink,
  type ProduccionDocumentLinkKind,
} from '../../domain/document.types'
import { useProduccionDocumentMutations, useProduccionDocumentTypeOptions } from '../composables/useProduccionDocuments'
/**
 * ProduccionDocumentUploadModal — sube uno o varios documentos (hasta 10 MB c/u; PDF, imágenes
 * y Office). Tipo desde la configuración y, opcionalmente, un vínculo (pedido, OT, cotización,
 * mueble o proveedor). Con `fixed` el vínculo viene dado por la ficha; con `fixed.clientId` solo
 * se ofrecen pedidos y cotizaciones de ese cliente. Se suben uno tras otro; los que fallan quedan.
 */

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ fixed?: ProduccionDocumentFixedLink; defaultType?: string }>()

const ALL_KINDS: ProduccionDocumentLinkKind[] = ['order', 'workOrder', 'quotation', 'furniture', 'supplier']
const fixedLink = computed(() => {
  for (const kind of ALL_KINDS) {
    const id = props.fixed?.[DOCUMENT_LINK_FIELD[kind]]
    if (id) return { kind, id }
  }
  return null
})
const clientScope = computed(() => props.fixed?.clientId || undefined)
const availableKinds = computed<ProduccionDocumentLinkKind[]>(() =>
  clientScope.value ? ['order', 'quotation'] : ALL_KINDS,
)
const kindOptions = computed(() => [
  { value: '', label: 'Sin vínculo' },
  ...availableKinds.value.map((k) => ({ value: k, label: ENTITY_KIND_LABELS[k as ProduccionEntityKind] })),
])

const { options: typeOptions } = useProduccionDocumentTypeOptions()
const { upload } = useProduccionDocumentMutations()

const docType = ref('')
const linkKind = ref<ProduccionDocumentLinkKind | ''>('')
const linkId = ref('')
const notes = ref('')
const dropped = ref<File | File[] | null>(null)
const queue = ref<{ file: File; title: string }[]>([])
const error = ref('')
const uploading = ref(false)

const { options: entityItems, isLoading: entityLoading } = useProduccionEntityOptions(
  computed(() => (fixedLink.value ? '' : linkKind.value)),
  computed(() => clientScope.value),
  open,
)

watch(open, (isOpen) => {
  if (!isOpen) return
  docType.value = props.defaultType || typeOptions.value[0]?.value || ''
  linkKind.value = ''
  linkId.value = ''
  notes.value = ''
  queue.value = []
  dropped.value = null
  error.value = ''
})
watch(typeOptions, (o) => {
  if (open.value && !docType.value) docType.value = o[0]?.value ?? ''
})
watch(linkKind, () => (linkId.value = ''))
watch(dropped, (files) => {
  if (!files) return
  const list = Array.isArray(files) ? files : [files]
  queue.value = [...queue.value, ...list.map((file) => ({ file, title: file.name.replace(/\.[^.]+$/, '') }))]
  dropped.value = null
})

async function submit() {
  if (!docType.value) {
    error.value = 'Seleccione el tipo de documento'
    return
  }
  if (!queue.value.length) {
    error.value = 'Agregue al menos un archivo'
    return
  }
  if (!fixedLink.value && linkKind.value && !linkId.value) {
    error.value = `Seleccione el ${ENTITY_KIND_LABELS[linkKind.value].toLowerCase()} o quite el vínculo`
    return
  }
  error.value = ''
  uploading.value = true
  const link: Partial<Record<DocumentLinkField, string>> = fixedLink.value
    ? { [DOCUMENT_LINK_FIELD[fixedLink.value.kind]]: fixedLink.value.id }
    : linkKind.value
      ? { [DOCUMENT_LINK_FIELD[linkKind.value]]: linkId.value }
      : {}
  let uploaded = 0
  for (const item of [...queue.value]) {
    try {
      await upload.mutateAsync({
        file: item.file,
        docType: docType.value,
        title: item.title.trim() || item.file.name,
        notes: notes.value.trim() || null,
        ...link,
      })
      queue.value = queue.value.filter((q) => q !== item)
      uploaded++
    } catch {
      void 0
    }
  }
  uploading.value = false
  if (uploaded) void markapAlert.toast.success(uploaded > 1 ? `${uploaded} documentos subidos` : 'Documento subido')
  if (!queue.value.length) open.value = false
}
</script>

<template>
  <BaseModal v-model="open" title="Subir documentos" size="lg" :persistent="queue.length > 0">
    <div class="space-y-4 p-1">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormSelect v-model="docType" label="Tipo de documento" :options="typeOptions" required class="sm:col-span-2" help="Para encontrarlo después por pestaña (ej. plano, contrato, factura). Los tipos se configuran en Configuración › Parametrización." />
        <template v-if="!fixedLink">
          <FormSelect v-model="linkKind" label="Vincular a" :options="kindOptions" help="Opcional. Si lo vincula a un pedido, OT, cotización, mueble o proveedor, el archivo también aparece en esa ficha." />
          <FormCombobox
            v-if="linkKind"
            v-model="linkId"
            :label="ENTITY_KIND_LABELS[linkKind]"
            :options="entityItems"
            :loading="entityLoading"
            placeholder="Buscar…"
          />
        </template>
      </div>
      <FileDropzone
        v-model="dropped"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
        :max-size="10 * 1024 * 1024"
        hint="PDF, imágenes u Office. Varios archivos a la vez (hasta 10 MB c/u)"
      />
      <p v-if="queue.length" class="text-theme-xs text-gray-500 dark:text-gray-400">Puede cambiar el título de cada archivo antes de subirlo.</p>
      <ul v-if="queue.length" class="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
        <li v-for="(q, i) in queue" :key="`${q.file.name}-${i}`" class="flex items-center gap-2 px-3 py-2 sm:gap-3">
          <FormInput v-model="q.title" size="sm" class="min-w-0 flex-1" :aria-label="`Título de ${q.file.name}`" />
          <span class="shrink-0 text-theme-xs text-gray-400">{{ formatFileSize(q.file.size) }}</span>
          <IconButton icon="lucide:x" label="Quitar" @click="queue.splice(i, 1)" />
        </li>
      </ul>
      <FormTextarea v-model="notes" label="Notas" :rows="2" placeholder="Opcional" help="Se guardan en todos los archivos de esta subida." />
      <p v-if="error" class="text-sm text-error-500">{{ error }}</p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <BaseButton variant="outline" @click="open = false">Cancelar</BaseButton>
        <BaseButton variant="primary" icon="lucide:upload" :loading="uploading" @click="submit">
          Subir {{ queue.length > 1 ? `${queue.length} archivos` : '' }}
        </BaseButton>
      </div>
    </template>
  </BaseModal>
</template>
