import { Cross2Icon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import type { StockBatchRow } from '@/api/contract'
import { EXPIRY_LABELS, type ExpiryStatus } from '@/lib/expiry'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { DataTableFacetedFilter } from '@/components/data-table/faceted-filter'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { BATCH_STATUS_OPTIONS } from './stock-be-columns'

const EXPIRY_OPTIONS = (Object.keys(EXPIRY_LABELS) as ExpiryStatus[]).map(
  (value) => ({ value, label: EXPIRY_LABELS[value] })
)

/** Ba mức cảnh báo: sắp đến hạn, cận hạn, cận hạn nghiêm trọng. */
const NEAR_EXPIRY: ExpiryStatus[] = ['info', 'warning', 'critical']

type Props = {
  table: Table<StockBatchRow>
  /** Chế độ BE: thêm lọc trạng thái lô + công tắc lô hết hàng. */
  beMode?: boolean
  includeEmpty?: boolean
  onIncludeEmptyChange?: (v: boolean) => void
}

export function StockToolbar({ table, beMode = false, includeEmpty = false, onIncludeEmptyChange }: Props) {
  const globalFilter = (table.getState().globalFilter as string) ?? ''
  const isFiltered =
    table.getState().columnFilters.length > 0 || globalFilter !== ''

  return (
    <div className='flex items-center justify-between'>
      <div className='flex flex-1 flex-col-reverse items-start gap-y-2 sm:flex-row sm:items-center sm:space-x-2'>
        <Input
          placeholder={beMode ? 'Tìm số lô, mã, tên hàng' : 'Tìm theo tên thuốc, mã thuốc, số lô...'}
          value={globalFilter}
          onChange={(e) => table.setGlobalFilter(e.target.value)}
          className='h-8 w-full sm:w-72'
        />
        <DataTableFacetedFilter
          column={table.getColumn('expiryStatus')}
          title='Hạn dùng'
          options={EXPIRY_OPTIONS}
        />
        {beMode && (
          <DataTableFacetedFilter
            column={table.getColumn('batchStatus')}
            title='Trạng thái lô'
            options={BATCH_STATUS_OPTIONS}
          />
        )}
        <Button
          variant='outline'
          size='sm'
          className='h-8'
          onClick={() =>
            table.getColumn('expiryStatus')?.setFilterValue(NEAR_EXPIRY)
          }
        >
          Chỉ hiện cận hạn
        </Button>
        {beMode && (
          <div className='flex items-center gap-2'>
            <Switch id='stock-include-empty' checked={includeEmpty} onCheckedChange={onIncludeEmptyChange} />
            <Label htmlFor='stock-include-empty' className='text-sm font-normal'>
              Gồm lô đã hết hàng
            </Label>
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
