<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApplicationAccess } from '@modules/applications/presentation/composables/useApplicationAccess'
import PageHeader from '@shared/presentation/components/ui/PageHeader.vue'
import LoadingState from '@shared/presentation/components/ui/LoadingState.vue'
import BaseAlert from '@shared/presentation/components/ui/BaseAlert.vue'
import { useContabilidadActivePeriod } from '../../../../presentation/composables/useContabilidadActivePeriod'
import {
  useContabilidadCreateJournal,
  useContabilidadJournalDetail,
  useContabilidadPostJournal,
  useContabilidadUpdateJournal,
} from '../composables/useContabilidadJournal'
import type { ContabilidadJournalEntryDetailDTO, CreateContabilidadJournalBody } from '../../domain/journal.types'
import { ASIENTO_HELP } from '../labels'
import ContabilidadAsientoForm from '../components/ContabilidadAsientoForm.vue'

const { canWrite } = useApplicationAccess('contabilidad')
const route = useRoute()
const router = useRouter()
const { activePeriod } = useContabilidadActivePeriod()

const entryId = computed(() => {
  const id = route.params.id
  return typeof id === 'string' && route.name === 'contabilidad-asiento-editar' ? id : undefined
})
const isEdit = computed(() => Boolean(entryId.value))

const { data: detailData, isLoading: loadingDetail } = useContabilidadJournalDetail(entryId)
const entry = computed(() => (isEdit.value ? (detailData.value?.entry ?? null) : null))
const notEditable = computed(() => Boolean(entry.value && entry.value.status !== 'DRAFT'))

const { mutate: createJournal, isPending: creating } = useContabilidadCreateJournal()
const { mutate: updateJournal, isPending: updating } = useContabilidadUpdateJournal()
const { mutate: postJournal, isPending: posting } = useContabilidadPostJournal()
const submitting = computed(() => creating.value || updating.value || posting.value)

function goDetail(id: string) {
  void router.push({ name: 'contabilidad-asiento-detalle', params: { id } })
}

function onSubmit({ body, post }: { body: CreateContabilidadJournalBody; post: boolean }) {
  const after = (saved: ContabilidadJournalEntryDetailDTO) => {
    if (!post) return goDetail(saved.id)
    postJournal(saved.id, {
      onSuccess: () => goDetail(saved.id),
      // Guardado como borrador aunque no se pudo publicar: se abre el detalle para corregir.
      onError: () => goDetail(saved.id),
    })
  }
  if (isEdit.value && entryId.value) {
    const { periodId: _p, ...patch } = body
    void _p
    updateJournal({ id: entryId.value, body: patch }, { onSuccess: after })
    return
  }
  createJournal(body, { onSuccess: after })
}

function goBack() {
  if (entryId.value) return goDetail(entryId.value)
  void router.push({ name: 'contabilidad-asientos-libro-diario' })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="isEdit ? 'Editar asiento' : 'Nuevo asiento'"
      subtitle="Registre la operación con sus cuentas en Debe y Haber"
      :help-items="ASIENTO_HELP.page"
      back
      @back="goBack"
    />

    <LoadingState v-if="isEdit && loadingDetail" class="py-12" />
    <BaseAlert v-else-if="notEditable" type="warning" title="Este asiento ya no se puede editar">
      Solo los borradores se editan. Para corregir un asiento publicado, reviértalo desde su detalle y registre uno nuevo.
    </BaseAlert>
    <ContabilidadAsientoForm
      v-else
      :period="activePeriod"
      :entry="entry"
      :submitting="submitting"
      :can-write="canWrite"
      @submit="onSubmit"
      @cancel="goBack"
    />
  </div>
</template>
