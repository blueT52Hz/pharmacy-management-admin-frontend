import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Table } from '@tanstack/react-table'
import { Plus, Search, X } from 'lucide-react'
import type { PurchaseReturnSummary } from '@/api/contract'
import type { PurchaseReturnsParams } from '@/api/hooks/use-purchase-returns'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { PurchaseReturnsAdvancedSearch } from './purchase-returns-advanced-search'
import { PurchaseReturnsExportMenu } from './purchase-returns-export-menu'
import { usePurchaseReturnsSearch } from './use-purchase-returns-search'

/** Ô "Theo mã phiếu trả" ▾ · [Đã chọn n] · + Trả hàng nhập · Xuất file · Ẩn hiện cột — như KiotViet. */
export function PurchaseReturnsToolbar({ table, params }: { table: Table<PurchaseReturnSummary>; params: PurchaseReturnsParams }) {
  const canWrite = useCan('stock-adjustment:create')
  const { search, patch } = usePurchaseReturnsSearch()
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
      <div data-tour='purchase-returns-search' className='relative w-full max-w-md'>
        <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
        <div className='absolute top-0 right-0'><PurchaseReturnsAdvancedSearch /></div>
        <Input className='h-8 ps-8 pe-9' placeholder='Theo mã phiếu trả' aria-label='Tìm theo mã phiếu trả'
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
          <Button size='sm' asChild data-tour='purchase-returns-add'>
            <Link to='/purchase-returns/new'><Plus className='size-4' /> Trả hàng nhập</Link>
          </Button>
        )}
        <PurchaseReturnsExportMenu params={params} selected={selected} />
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
