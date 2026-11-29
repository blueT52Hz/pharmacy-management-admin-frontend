import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Table } from '@tanstack/react-table'
import { Plus, Search, X } from 'lucide-react'
import type { InternalUseSummary } from '@/api/contract'
import type { InternalUsesParams } from '@/api/hooks/use-internal-uses'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { InternalUsesExportMenu } from './internal-uses-export-menu'
import { useInternalUsesSearch } from './use-internal-uses-search'

/** Ô tìm theo mã · [Đã chọn n] · + Xuất dùng nội bộ · Xuất file · Ẩn hiện cột — như KiotViet. */
export function InternalUsesToolbar({ table, params }: { table: Table<InternalUseSummary>; params: InternalUsesParams }) {
  const canCreate = useCan('stock-adjustment:create')
  const { search, patch } = useInternalUsesSearch()
  const [text, setText] = useState(search.code ?? '')
  const q = useDebouncedValue(text.trim(), 300)
  // Gõ xong mới ghi URL (debounce) — tránh mỗi phím một lần gọi API.
  useEffect(() => {
    if ((search.code ?? '') !== q) patch({ code: q || undefined })
  }, [q]) // eslint-disable-line react-hooks/exhaustive-deps
  const selected = table.getSelectedRowModel().rows.map((r) => r.original)

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <div data-tour='internal-uses-search' className='relative w-full max-w-md'>
        <Search className='text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
        <Input
          className='h-8 ps-8'
          placeholder='Theo mã xuất dùng nội bộ'
          aria-label='Tìm theo mã xuất dùng nội bộ'
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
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
        {canCreate && (
          <Button size='sm' asChild data-tour='internal-uses-add'>
            <Link to='/internal-uses/new'>
              <Plus className='size-4' /> Xuất dùng nội bộ
            </Link>
          </Button>
        )}
        <InternalUsesExportMenu params={params} selected={selected} />
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
