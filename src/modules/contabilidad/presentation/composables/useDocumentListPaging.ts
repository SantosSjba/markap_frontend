import { computed, ref, watch, type Ref } from 'vue'
import { paginate } from '../../domain/document-rules'

/**
 * Paginación en cliente para listados que el backend devuelve completos (por periodo).
 * Vuelve a la página 1 cuando cambian los filtros (`resetOn`).
 */
export function useDocumentListPaging<T>(rows: Ref<T[]>, resetOn: () => unknown, initialSize = 20) {
  const page = ref(1)
  const pageSize = ref(initialSize)
  watch(resetOn, () => (page.value = 1))
  watch(rows, (list) => {
    const last = Math.max(1, Math.ceil(list.length / pageSize.value))
    if (page.value > last) page.value = last
  })
  const pageRows = computed(() => paginate(rows.value, page.value, pageSize.value))
  const paginationProps = computed(() => {
    const totalPages = Math.max(1, Math.ceil(rows.value.length / pageSize.value))
    return {
      currentPage: page.value,
      totalPages,
      totalItems: rows.value.length,
      pageSize: pageSize.value,
      hasPrevPage: page.value > 1,
      hasNextPage: page.value < totalPages,
      showPageSize: true,
      pageSizeOptions: [10, 20, 50, 100],
    }
  })
  function onPage(p: number) {
    page.value = p
  }
  function onSize(s: number) {
    pageSize.value = s
    page.value = 1
  }
  return { page, pageSize, pageRows, paginationProps, onPage, onSize }
}
