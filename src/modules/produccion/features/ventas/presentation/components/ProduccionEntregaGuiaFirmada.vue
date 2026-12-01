<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@shared/presentation/components/ui/BaseButton.vue'
import BaseCard from '@shared/presentation/components/ui/BaseCard.vue'
import AppIcon from '@shared/presentation/components/ui/AppIcon.vue'
import HelpTooltip from '@shared/presentation/components/ui/HelpTooltip.vue'
import FileDropzone from '@shared/presentation/components/forms/FileDropzone.vue'
import { markapAlert } from '@shared/presentation/composables/useMarkapAlert'
import { useOpenStoredFile } from '@shared/presentation/composables/useOpenStoredFile'
import { getApiErrorMessage } from '@shared/utils/apiErrorMessage'
import { PRODUCCION_APP_SLUG } from '../../../../config/app.constants'
import { useDeliveryMutations } from '../composables/useProduccionSales'
import type { ProduccionDeliveryDetail } from '../../domain/sales.types'
/**
 * ProduccionEntregaGuiaFirmada — guía firmada de la entrega: muestra si ya está adjunta
 * (abrirla) y permite subirla o reemplazarla mientras la entrega no esté cancelada.
 */

const props = defineProps<{ delivery: ProduccionDeliveryDetail; canWrite: boolean }>()

const { openStoredFile } = useOpenStoredFile(PRODUCCION_APP_SLUG)
const { uploadSignedGuide } = useDeliveryMutations()
const dropped = ref<File | File[] | null>(null)
const canUpload = computed(() => props.canWrite && props.delivery.status !== 'CANCELLED')

async function upload() {
  const file = Array.isArray(dropped.value) ? dropped.value[0] : dropped.value
  if (!file) return
  try {
    await uploadSignedGuide.mutateAsync({ id: props.delivery.id, file })
    dropped.value = null
    void markapAlert.toast.success('Guía firmada adjuntada')
  } catch (e) {
    void markapAlert.toast.error('No se pudo adjuntar la guía', getApiErrorMessage(e))
  }
}
</script>

<template>
  <BaseCard padding="sm" class="block">
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <AppIcon icon="lucide:file-signature" :size="18" />
          </span>
          <div>
            <p class="flex items-center gap-1 text-sm font-medium text-gray-800 dark:text-white/90">
              Guía firmada
              <HelpTooltip :size="13" width="w-64" text="Guía de remisión firmada por quien recibe los muebles. Es la constancia de que la entrega se realizó." />
            </p>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              {{ delivery.signedGuideArchivoId ? 'Adjunta a esta entrega.' : 'Aún no se adjuntó la guía firmada por el cliente.' }}
            </p>
          </div>
        </div>
        <BaseButton
          v-if="delivery.signedGuideArchivoId"
          variant="outline"
          size="sm"
          icon="lucide:external-link"
          class="w-full sm:w-auto"
          @click="openStoredFile({ archivoId: delivery.signedGuideArchivoId })"
        >
          Abrir guía
        </BaseButton>
      </div>
      <template v-if="canUpload">
        <FileDropzone
          v-model="dropped"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
          :max-size="10 * 1024 * 1024"
          :label="delivery.signedGuideArchivoId ? 'Reemplazar la guía' : 'Adjuntar la guía'"
          hint="PDF, imagen u Office (hasta 10 MB)"
        />
        <div v-if="dropped" class="flex justify-end">
          <BaseButton variant="primary" size="sm" icon="lucide:upload" class="w-full sm:w-auto" :loading="uploadSignedGuide.isPending.value" @click="upload">Subir guía</BaseButton>
        </div>
      </template>
    </div>
  </BaseCard>
</template>
