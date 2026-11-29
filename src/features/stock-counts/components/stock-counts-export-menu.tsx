import { useState } from 'react'
import { ChevronDown, FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCanSeeCost } from '@/hooks/use-can'
import type { StockCountSummary } from '@/api/contract'
import { fetchAllStockCounts, fetchStockCountDetails, type StockCountsParams } from '@/api/hooks/use-stock-counts'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { downloadStockCountDetailsCsv, downloadStockCountsCsv } from './stock-counts-export'

/**
 * Xuất file như KiotViet: "File tổng quan" (mỗi phiếu một dòng) | "File chi tiết" (mỗi lô một dòng).
 * Có phiếu đang chọn → chỉ xuất các phiếu đó; không thì xuất toàn bộ phiếu đang lọc.
 */
export function StockCountsExportMenu({ params, selected }: { params: StockCountsParams; selected: StockCountSummary[] }) {
  // Không có quyền xem giá nhập: BE trả tiền = null (K8) → file xuất sẽ toàn 0, ẩn hẳn nút.
  const seeCost = useCanSeeCost()
  const [busy, setBusy] = useState(false)

  const run = async (kind: 'summary' | 'detail') => {
    setBusy(true)
    try {
      const rows = selected.length ? selected : await fetchAllStockCounts(params)
      if (rows.length === 0) {
        toast.info('Không có phiếu nào để xuất')
        return
      }
      if (kind === 'summary') downloadStockCountsCsv(rows)
      else downloadStockCountDetailsCsv(await fetchStockCountDetails(rows))
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setBusy(false)
    }
  }

  if (!seeCost) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='outline' size='sm' disabled={busy} data-tour='stock-counts-export'>
          {busy ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />}
          Xuất file{selected.length ? ` (${selected.length})` : ''}
          <ChevronDown className='size-3.5' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        <DropdownMenuItem onSelect={() => void run('summary')}>File tổng quan</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run('detail')}>File chi tiết</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
