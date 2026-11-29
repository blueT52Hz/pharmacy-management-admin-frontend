import { Link } from '@tanstack/react-router'
import type { Table } from '@tanstack/react-table'
import { Plus, X } from 'lucide-react'
import type { StockCountSummary } from '@/api/contract'
import type { StockCountsParams } from '@/api/hooks/use-stock-counts'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { StockCountsAdvancedSearch } from './stock-counts-advanced-search'
import { StockCountsExportMenu } from './stock-counts-export-menu'

type Props = { table: Table<StockCountSummary>; params: StockCountsParams }

/** Ô tìm (kèm tìm nâng cao) · [Đã chọn n] · + Kiểm kho · Xuất file · Hiển thị cột — như KiotViet. */
export function StockCountsToolbar({ table, params }: Props) {
  const canCount = useCan('stock-adjustment:create')
  const selected = table.getSelectedRowModel().rows.map((r) => r.original)

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <StockCountsAdvancedSearch />
      {selected.length > 0 && (
        <div className='bg-primary/10 text-primary flex h-8 items-center gap-2 rounded-md ps-3 pe-1 text-sm font-medium'>
          Đã chọn {selected.length} phiếu
          <Button variant='ghost' size='icon' className='size-6' aria-label='Bỏ chọn' onClick={() => table.resetRowSelection()}>
            <X className='size-3.5' />
          </Button>
        </div>
      )}
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canCount && (
          <Button size='sm' asChild data-tour='stock-counts-add'>
            <Link to='/stock-counts/new'>
              <Plus className='size-4' /> Kiểm kho
            </Link>
          </Button>
        )}
        <StockCountsExportMenu params={params} selected={selected} />
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
