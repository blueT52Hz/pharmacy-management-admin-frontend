import { getCoreRowModel, useReactTable } from '@tanstack/react-table'

const NO_DATA: never[] = []

interface Options {
  /** Trang đang chọn, đếm từ 1 (theo API). */
  page: number
  pageSize: number
  pageCount: number
  /** Đang hiện dữ liệu cũ chờ trang mới: `pageCount` chưa chắc đúng nên bỏ qua thao tác chuyển trang. */
  locked: boolean
  onChange: (page: number, pageSize: number) => void
}

/**
 * Bảng TanStack "rỗng" chỉ giữ trạng thái phân trang phía BE, để các bảng vẽ tay của danh mục tương tác dùng chung
 * `DataTablePagination` với các trang khác.
 */
export function useServerPaginationTable({ page, pageSize, pageCount, locked, onChange }: Options) {
  const pagination = { pageIndex: page - 1, pageSize }
  // eslint-disable-next-line react-hooks/incompatible-library
  return useReactTable<never>({
    data: NO_DATA,
    columns: NO_DATA,
    pageCount,
    manualPagination: true,
    state: { pagination },
    onPaginationChange: (updater) => {
      if (locked) return
      const next = typeof updater === 'function' ? updater(pagination) : updater
      onChange(next.pageIndex + 1, next.pageSize)
    },
    getCoreRowModel: getCoreRowModel(),
  })
}
