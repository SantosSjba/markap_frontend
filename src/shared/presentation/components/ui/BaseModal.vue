<script lang="ts">
const openModals: symbol[] = []
</script>

<script setup lang="ts">
import { onBeforeUnmount, useId, watch } from 'vue'
import { Button } from '../../ui/button'
import { XIcon } from '../../icons/layout'
/**
 * BaseModal — modal genérico con el aspecto del `Dialog` de TailAdmin
 * (título, cuerpo con scroll, pie opcional con slot `footer`).
 * Mantiene su propia pila de apertura en lugar de Reka `Dialog`: así no atrapa el foco
 * ni bloquea los SweetAlert (con inputs) que se abren encima del modal.
 *
 * En móvil (< sm) se muestra como hoja inferior: pegada al pie, a todo el ancho, con
 * esquinas superiores redondeadas, y los botones del pie apilados a todo el ancho
 * (la acción principal, que va al final del slot, queda arriba).
 */

interface Props {
  modelValue: boolean
  title?: string
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
  closable?: boolean
  persistent?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  size: 'md',
  closable: true,
  persistent: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  close: []
}>()

const sizeClasses = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  full: 'sm:max-w-[calc(100%-2rem)]',
}

const close = () => {
  if (props.closable) {
    emit('update:modelValue', false)
    emit('close')
  }
}

const handleBackdropClick = () => {
  if (!props.persistent) {
    close()
  }
}

const titleId = `modal-title-${useId()}`

/**
 * Pila de modales abiertos: Escape cierra solo el de arriba y el scroll del
 * body se restaura cuando se cierra el último (también si la vista se desmonta
 * con el modal abierto).
 */
const token = Symbol('modal')

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || openModals[openModals.length - 1] !== token || props.persistent) return
  e.stopPropagation()
  close()
}

function release() {
  const index = openModals.indexOf(token)
  if (index === -1) return
  openModals.splice(index, 1)
  document.removeEventListener('keydown', onKeydown)
  if (openModals.length === 0) document.body.style.overflow = ''
}

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      if (openModals.includes(token)) return
      openModals.push(token)
      document.body.style.overflow = 'hidden'
      document.addEventListener('keydown', onKeydown)
    } else {
      release()
    }
  },
  { immediate: true },
)

onBeforeUnmount(release)
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-100"
      leave-active-class="transition-opacity duration-100"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="modelValue"
        class="fixed inset-0 z-100 flex items-end justify-center overflow-y-auto sm:items-center sm:p-4"
      >
        <!-- Backdrop (DialogOverlay de TailAdmin) -->
        <div
          data-slot="dialog-overlay"
          class="fixed inset-0 bg-black/50 supports-backdrop-filter:backdrop-blur-xs dark:bg-black/70"
          @click="handleBackdropClick"
        />

        <!-- Contenido (DialogContent de TailAdmin) -->
        <Transition
          enter-active-class="transition-all duration-200 sm:duration-100"
          leave-active-class="transition-all duration-150 sm:duration-100"
          enter-from-class="max-sm:translate-y-full sm:opacity-0 sm:scale-95"
          leave-to-class="max-sm:translate-y-full sm:opacity-0 sm:scale-95"
          appear
        >
          <div
            v-if="modelValue"
            role="dialog"
            aria-modal="true"
            data-slot="dialog-content"
            :aria-labelledby="title ? titleId : undefined"
            :class="[
              'relative flex max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-2xl border-t border-gray-200 bg-white text-sm text-gray-700 shadow-theme-lg outline-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-[calc(100%-2rem)] sm:rounded-2xl sm:border dark:border-gray-800 dark:bg-[#1E2635] dark:text-gray-300',
              sizeClasses[size],
            ]"
          >
            <!-- Header -->
            <div
              v-if="title || $slots.title || closable"
              data-slot="dialog-header"
              class="flex shrink-0 items-start gap-2 border-b border-gray-100 px-4 pt-5 pb-4 sm:px-6 sm:pt-6 dark:border-gray-800"
              :class="closable ? 'pe-14' : undefined"
            >
              <slot name="title">
                <h3
                  v-if="title"
                  :id="titleId"
                  data-slot="dialog-title"
                  class="text-lg font-semibold text-gray-800 dark:text-white/90"
                >
                  {{ title }}
                </h3>
              </slot>
              <Button
                v-if="closable"
                variant="ghost"
                size="icon-sm"
                class="absolute end-3 top-3 rounded-full text-gray-400 hover:text-gray-700 dark:text-gray-400 dark:hover:text-white"
                aria-label="Cerrar"
                @click="close"
              >
                <XIcon />
              </Button>
            </div>

            <!-- Body: única zona con scroll; encabezado y pie quedan fijos -->
            <div
              class="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6"
              :class="[title || $slots.title || closable ? 'pt-5' : 'pt-6', !$slots.footer && 'max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]']"
            >
              <slot />
            </div>

            <!-- Footer (DialogFooter de TailAdmin) -->
            <div
              v-if="$slots.footer"
              data-slot="dialog-footer"
              :class="[
                'shrink-0 border-t border-gray-100 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4 dark:border-gray-800',
                // Móvil: botones apilados a todo el ancho, la acción principal (última) arriba.
                // Cubre el pie con botones sueltos y con un contenedor flex (y grupos dentro).
                'max-sm:flex max-sm:flex-col-reverse max-sm:gap-2 max-sm:[&>*]:w-full',
                'max-sm:[&_.flex]:flex-col-reverse max-sm:[&_.flex]:items-stretch max-sm:[&_.flex]:gap-2',
                'max-sm:[&_button]:w-full max-sm:[&_button]:justify-center max-sm:[&_a]:w-full max-sm:[&_a]:justify-center',
              ]"
            >
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
