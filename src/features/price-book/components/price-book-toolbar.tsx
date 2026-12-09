import { useState } from 'react'
import type { Table } from '@tanstack/react-table'
import { FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { fetchAllPriceRows, type PriceRowsParams } from '@/api/hooks/use-price-books'
import { Button } from '@/components/ui/button'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import type { PriceTableRow } from '../group-price-rows'
import { downloadPriceRowsCsv } from './price-book-export'
import { PriceProductPicker } from './price-product-picker'
import { usePriceBookSearch } from './use-price-book-search'

type Props = { table: Table<PriceTableRow>; params: PriceRowsParams }

/** Ô chọn hàng "Theo mã, tên hàng" · Xuất file · Hiển thị cột. */
export function PriceBookToolbar({ table, params }: Props) {
  const { search, patch } = usePriceBookSearch()
  const [exporting, setExporting] = useState(false)
  const exportAll = async () => {
    setExporting(true)
    try {
      const rows = await fetchAllPriceRows(params)
      if (rows.length === 0) toast.info('Không có dòng nào để xuất')
      else downloadPriceRowsCsv(rows)
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div role='toolbar' className='flex flex-wrap items-center gap-2'>
      <PriceProductPicker
        value={search.codes ?? []}
        onChange={(codes) => patch({ codes: codes.length ? codes : undefined })}
      />
      <div className='ms-auto flex flex-wrap items-center gap-2'>
        <Button data-tour='price-book-export' variant='outline' size='sm' onClick={exportAll} disabled={exporting}>
          {exporting ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
        </Button>
        <DataTableViewOptions table={table} />
      </div>
    </div>
  )
}
