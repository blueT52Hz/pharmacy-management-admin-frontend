import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Table } from '@tanstack/react-table'
import { FileDown, Loader2, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { StockCountSummary } from '@/api/contract'
import { fetchAllStockCounts, type StockCountsParams } from '@/api/hooks/use-stock-counts'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { downloadStockCountsCsv } from './stock-counts-export'
import { useStockCountsSearch } from './use-stock-counts-search'

type Props = { table: Table<StockCountSummary>; params: StockCountsParams }

/** Ô "Theo mã phiếu kiểm" · + Kiểm kho · Xuất file · Hiển thị cột — như KiotViet. */
export function StockCountsToolbar({ table, params }: Props) {
  const canCount = useCan('stock_count:count')
  const { search, patch } = useStockCountsSearch()

  // Gõ → debounce 300ms → URL. URL đổi từ ngoài (Bỏ lọc) → đồng bộ lại ô.
  const [text, setText] = useState(search.code ?? '')
  const debounced = useDebouncedValue(text.trim(), 300)
  useEffect(() => {
    if (debounced !== (search.code ?? '')) patch({ code: debounced || undefined })
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setText((t) => (t.trim() === (search.code ?? '') ? t : (search.code ?? '')))
  }, [search.code])

  const [exporting, setExporting] = useState(false)
  const exportAll = async () => {
    setExporting(true)
    try {
      const rows = await fetchAllStockCounts(params)
      if (rows.length === 0) toast.info('Không có phiếu nào để xuất')
      else downloadStockCountsCsv(rows)
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <div className='border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex h-9 w-full items-center gap-2 rounded-md border bg-transparent px-2.5 text-sm shadow-xs focus-within:ring-[3px] sm:max-w-sm'>
        <Search className='text-muted-foreground size-4 shrink-0' />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Theo mã phiếu kiểm'
          aria-label='Theo mã phiếu kiểm'
          className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none'
        />
      </div>
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        {canCount && (
          <Button size='sm' asChild>
            <Link to='/stock-counts/new'>
              <Plus className='size-4' /> Kiểm kho
            </Link>
          </Button>
        )}
        <Button variant='outline' size='sm' onClick={exportAll} disabled={exporting}>
          {exporting ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
        </Button>
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
