<script setup lang="ts">
import { computed } from 'vue'
import AdminLayout from '@app/layouts/AdminLayout.vue'
import { useArquitecturaAppLayout } from '../composables/useArquitecturaAppLayout'
/**
 * ArquitecturaLayout — shell de TailAdmin (`AdminLayout`) con el menú estático de `arquitectura`.
 * Notificaciones: filtradas a esta app en el header.
 */

const { application, menus } = useArquitecturaAppLayout()

const applicationInfo = computed(() =>
  application.value
    ? {
        name: application.value.name,
        slug: application.value.slug,
        icon: application.value.icon,
        color: application.value.color,
      }
    : { name: 'Carolina Zavala Arquitectura', slug: 'arquitectura', icon: 'palette', color: '#E5533D' },
)
</script>

<template>
  <AdminLayout
    :menus="menus"
    :application="applicationInfo"
    minimal-user-menu
    profile-to="/arquitectura/perfil"
    notifications-application-slug="arquitectura"
  >
    <router-view />
  </AdminLayout>
</template>
