import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableFacetedFilter } from './faceted-filter'
import { DataTableViewOptions } from './view-options'

type Props<TData> = {
  table: Table<TData>
  placeholder: string
  /** Nhãn lọc trạng thái; bỏ qua nếu bảng không có cột `isActive`. */
  statusOptions?: { label: string; value: string }[]
  /** Bộ lọc riêng của bảng, đặt sau ô tìm kiếm. */
  filters?: React.ReactNode
}

/**
 * Toolbar cho bảng lọc ở CLIENT (không phân trang server): lọc tức thì nên
 * không cần debounce, state nằm hẳn trong table.
 */
export function ClientTableToolbar<TData>({
  table,
  placeholder,
  statusOptions,
  filters,
}: Props<TData>) {
  const globalFilter = (table.getState().globalFilter as string) ?? ''
  const isFiltered =
    table.getState().columnFilters.length > 0 || globalFilter !== ''

  return (
    <div data-tour='table-toolbar' className='flex items-center justify-between'>
      <div className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'>
        <Input
          data-tour='table-search'
          placeholder={placeholder}
          value={globalFilter}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
          className='h-8 w-full sm:w-72'
        />
        {/* Gom cụm lọc vào một phần tử để gắn mốc hướng dẫn (lặp đúng class của khối cha để khoảng cách giữ nguyên); không render khi không có bộ lọc. */}
        {(filters || statusOptions) && (
          <div
            data-tour='table-filters'
            className='flex flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'
          >
            {filters}
            {statusOptions && (
              <DataTableFacetedFilter
                column={table.getColumn('isActive')}
                title='Trạng thái'
                options={statusOptions}
              />
            )}
          </div>
        )}
        {isFiltered && (
          <Button
            variant='ghost'
            onClick={() => {
              table.resetColumnFilters()
              table.setGlobalFilter('')
            }}
            className='h-8 px-2 lg:px-3'
          >
            Bỏ lọc
            <Cross2Icon className='ms-2 h-4 w-4' />
          </Button>
        )}
      </div>
      <DataTableViewOptions table={table} />
    </div>
  )
}
