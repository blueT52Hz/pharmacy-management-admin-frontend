import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import {
  SALES_ORDER_STATUS_LABELS,
  type SalesOrderDetail,
  type SalesOrderStatus,
} from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { salesOrderStatusLabel } from './sales-orders-columns'

const STATUS_KEYS = Object.keys(SALES_ORDER_STATUS_LABELS) as SalesOrderStatus[]

type Props = {
  table: Table<SalesOrderDetail>
  /** Chế độ BE: ô tìm do bảng cha giữ (debounce → gửi server), không dùng globalFilter client. */
  be?: { search: string; onSearchChange: (v: string) => void }
}

export function SalesOrdersToolbar({ table, be }: Props) {
  const real = isRealDomain('sales-order')
  const options = STATUS_KEYS.map((value) => ({
    value,
    label: salesOrderStatusLabel(value),
  }))
  const searchValue = be ? be.search : ((table.getState().globalFilter as string) ?? '')
  const statusCount =
    ((table.getColumn('status')?.getFilterValue() as string[] | undefined) ?? []).length
  const isFiltered = table.getState().columnFilters.length > 0 || searchValue !== ''

  return (
    <div className='flex items-center justify-between'>
      <div data-tour='sales-orders-filters' className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'>
        <Input
          placeholder={
            real
              ? 'Tìm theo mã hoá đơn, SĐT khách'
              : 'Tìm theo mã hoá đơn, tên khách...'
          }
          value={searchValue}
          onChange={(e) =>
            be ? be.onSearchChange(e.target.value) : table.setGlobalFilter(e.target.value)
          }
          className='h-8 w-full sm:w-72'
        />
        <DataTableFacetedFilter
          column={table.getColumn('status')}
          title='Trạng thái'
          options={options}
        />
        {/* R10: BE chỉ lọc 1 trạng thái; chọn nhiều thì bảng cha bỏ lọc. */}
        {real && statusCount > 1 && (
          <span className='text-muted-foreground text-xs'>Chỉ lọc được một trạng thái mỗi lần</span>
        )}
        {isFiltered && (
          <Button
            variant='ghost'
            onClick={() => {
              table.resetColumnFilters()
              if (be) be.onSearchChange('')
              else table.setGlobalFilter('')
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
