import { useState } from 'react'
import { ChevronDown, FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCanSeeCost } from '@/hooks/use-can'
import type { InternalUseSummary } from '@/api/contract'
import { fetchAllInternalUses, fetchInternalUseDetails, type InternalUsesParams } from '@/api/hooks/use-internal-uses'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { downloadInternalUseDetailsCsv, downloadInternalUsesCsv } from './internal-uses-export'

/** Xuất file như KiotViet: tổng quan | chi tiết. Có phiếu đang chọn → chỉ xuất các phiếu đó. */
export function InternalUsesExportMenu({ params, selected }: { params: InternalUsesParams; selected: InternalUseSummary[] }) {
  // Không có quyền xem giá nhập: BE trả tiền = null (K8) → file xuất sẽ toàn 0, ẩn hẳn nút.
  const seeCost = useCanSeeCost()
  const [busy, setBusy] = useState(false)

  const run = async (kind: 'summary' | 'detail') => {
    setBusy(true)
    try {
      const rows = selected.length ? selected : await fetchAllInternalUses(params)
      if (rows.length === 0) {
        toast.info('Không có phiếu nào để xuất')
        return
      }
      if (kind === 'summary') downloadInternalUsesCsv(rows)
      else downloadInternalUseDetailsCsv(await fetchInternalUseDetails(rows))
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
        <Button variant='outline' size='sm' disabled={busy} data-tour='internal-uses-export'>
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
