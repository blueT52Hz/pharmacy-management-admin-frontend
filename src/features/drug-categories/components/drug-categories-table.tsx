import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import type { DrugCategory } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { createTextGlobalFilter } from '@/lib/client-table-filters'
import { ClientTableToolbar, SimpleDataTable } from '@/components/data-table'
import { drugCategoriesColumns as columns } from './drug-categories-columns'

const EMPTY_ROWS: DrugCategory[] = []

const globalFilterFn = createTextGlobalFilter<DrugCategory>((c) => [c.name])

export function DrugCategoriesTable() {
  const { data, isLoading } = useDrugCategories()

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data ?? EMPTY_ROWS,
    columns,
    globalFilterFn,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const hasFilter = !!table.getState().globalFilter

  return (
    <SimpleDataTable
      table={table}
      columnCount={columns.length}
      isLoading={isLoading}
      emptyText={
        hasFilter
          ? 'Không tìm thấy nhóm thuốc nào khớp điều kiện lọc'
          : 'Chưa có nhóm thuốc nào'
      }
      toolbar={
        <ClientTableToolbar table={table} placeholder='Tìm theo tên nhóm...' />
      }
    />
  )
}
