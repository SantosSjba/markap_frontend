import { computed, ref, watch, type Ref } from 'vue'
import { paginateRows } from '../../domain/pagination'

/**
 * Paginación en cliente con la forma que espera `BasePagination` (`v-bind="pagination"`).
 * Vuelve a la página 1 cuando cambia la cantidad de filas (filtros, periodo).
 */
export function useClientPagination<T>(rows: Ref<readonly T[]>, initialSize = 20) {
  const page = ref(1)
  const pageSize = ref(initialSize)
  watch(
    () => rows.value.length,
    () => {
      page.value = 1
    },
  )
  const pageRows = computed(() => paginateRows(rows.value, page.value, pageSize.value))
  const pagination = computed(() => {
    const totalPages = Math.max(1, Math.ceil(rows.value.length / pageSize.value))
    return {
      currentPage: Math.min(page.value, totalPages),
      totalPages,
      totalItems: rows.value.length,
      pageSize: pageSize.value,
      hasPrevPage: page.value > 1,
      hasNextPage: page.value < totalPages,
      showPageSize: true,
      pageSizeOptions: [10, 20, 50, 100],
    }
  })
  function setPage(p: number) {
    page.value = p
  }
  function setPageSize(size: number) {
    pageSize.value = size
    page.value = 1
  }
  return { page, pageSize, pageRows, pagination, setPage, setPageSize }
}
