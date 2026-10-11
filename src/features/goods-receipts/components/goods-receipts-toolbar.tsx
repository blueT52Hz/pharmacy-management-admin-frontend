import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import {
  GOODS_RECEIPT_STATUS_LABELS,
  type GoodsReceiptStatus,
  type GoodsReceiptWithLines,
} from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { DataTableViewOptions } from '@/components/data-table/view-options'

const STATUS_OPTIONS = (
  Object.keys(GOODS_RECEIPT_STATUS_LABELS) as GoodsReceiptStatus[]
).map((value) => ({ value, label: GOODS_RECEIPT_STATUS_LABELS[value] }))

export function GoodsReceiptsToolbar({
  table,
}: {
  table: Table<GoodsReceiptWithLines>
}) {
  const globalFilter = (table.getState().globalFilter as string) ?? ''
  const isFiltered =
    table.getState().columnFilters.length > 0 || globalFilter !== ''

  return (
    <div className='flex items-center justify-between'>
      <div className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'>
        <Input
          placeholder='Tìm theo mã phiếu, số hoá đơn, nhà cung cấp...'
          value={globalFilter}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
          className='h-8 w-full sm:w-72'
        />
        <DataTableFacetedFilter
          column={table.getColumn('status')}
          title='Trạng thái'
          options={STATUS_OPTIONS}
        />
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
