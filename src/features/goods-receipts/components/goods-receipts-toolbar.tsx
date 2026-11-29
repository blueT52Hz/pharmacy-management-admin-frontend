import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Table } from '@tanstack/react-table'
import { Plus, Search, Settings, X } from 'lucide-react'
import type { GoodsReceiptSummary } from '@/api/contract'
import type { GoodsReceiptsParams } from '@/api/hooks/use-goods-receipts'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { GoodsReceiptsAdvancedSearch } from './goods-receipts-advanced-search'
import { GoodsReceiptsExportMenu } from './goods-receipts-export-menu'
import { useGoodsReceiptsSearch } from './use-goods-receipts-search'

/** Ô "Theo mã phiếu nhập" ▾ · [Đã chọn n] · + Nhập hàng · Xuất file · Ẩn hiện cột — như KiotViet. */
export function GoodsReceiptsToolbar({ table, params }: { table: Table<GoodsReceiptSummary>; params: GoodsReceiptsParams }) {
  const canWrite = useCan('goods-receipt:create')
  const canSettings = useCan('product:update')
  const { search, patch } = useGoodsReceiptsSearch()
  const [text, setText] = useState(search.code ?? '')
  const q = useDebouncedValue(text.trim(), 300)
  useEffect(() => {
    if ((search.code ?? '') !== q) patch({ code: q || undefined })
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if ((search.code ?? '') !== q) setText(search.code ?? '')
  }, [search.code]) // eslint-disable-line react-hooks/exhaustive-deps
  const selected = table.getSelectedRowModel().rows.map((r) => r.original)

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <div data-tour='goods-receipts-search' className='relative w-full max-w-md'>
        <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
        <div className='absolute top-0 right-0'><GoodsReceiptsAdvancedSearch /></div>
        <Input className='h-8 ps-8 pe-9' placeholder='Theo mã phiếu nhập' aria-label='Tìm theo mã phiếu nhập'
          value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      {selected.length > 0 && (
        <div className='bg-primary/10 text-primary flex h-8 items-center gap-2 rounded-md ps-3 pe-1 text-sm font-medium'>
          Đã chọn {selected.length} phiếu
          <Button variant='ghost' size='icon' className='size-6' aria-label='Bỏ chọn' onClick={() => table.resetRowSelection()}>
            <X className='size-3.5' />
          </Button>
        </div>
      )}
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canWrite && (
          <Button size='sm' asChild data-tour='goods-receipts-add'>
            <Link to='/goods-receipts/new'><Plus className='size-4' /> Nhập hàng</Link>
          </Button>
        )}
        <GoodsReceiptsExportMenu params={params} selected={selected} />
        <DataTableViewOptions table={table} />
        {canSettings && (
          <Button variant='outline' size='icon' className='size-8' asChild>
            <Link to='/settings/purchase' aria-label='Thiết lập mua hàng'><Settings className='size-4' /></Link>
          </Button>
        )}
      </div>
    </div>
  )
}
