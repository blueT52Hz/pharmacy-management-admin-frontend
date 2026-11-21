import { useState } from 'react'
import type { Column } from '@tanstack/react-table'
import { FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCanSeeCost } from '@/hooks/use-can'
import type { DrugListItem, DrugListSummary } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { fetchAllDrugs, type UseDrugsParams } from '@/api/hooks/use-drugs'
import { useUnits } from '@/api/hooks/use-units'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { TableCell, TableRow } from '@/components/ui/table'
import { BeMissingIf } from './be-missing-if'
import { downloadDrugsCsv } from './drugs-export-csv'

/** Cột nào có số tổng ở dòng tổng (theo id/accessorKey của cột). */
const SUMMARY_VALUE: Partial<Record<string, (s: DrugListSummary) => number>> = {
  qtyOnHand: (s) => s.qtyOnHand,
}

/** Dòng tổng ngay dưới tiêu đề (như KiotViet): cộng tồn kho của TOÀN BỘ kết quả lọc. */
export function DrugsSummaryRow({ columns, summary }: { columns: Column<DrugListItem>[]; summary: DrugListSummary }) {
  return (
    <TableRow className='bg-muted/50 hover:bg-muted/50 font-semibold'>
      {columns.map((col) => {
        const get = SUMMARY_VALUE[col.id]
        return (
          <TableCell key={col.id} className={cn(col.columnDef.meta?.className, 'tabular-nums')}>
            {/* Chế độ BE: tổng tồn cộng từ tồn minh hoạ → đỏ gạch ngang. */}
            {get ? <BeMissingIf field={col.id}>{get(summary).toLocaleString('vi-VN')}</BeMissingIf> : null}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

/** "Xuất file" khi chưa chọn hàng nào: xuất toàn bộ kết quả đang lọc/sắp xếp, mọi trang. */
export function DrugsExportAllButton({ params }: { params: Omit<UseDrugsParams, 'page' | 'pageSize'> }) {
  const { data: categories } = useDrugCategories()
  const { data: units } = useUnits()
  const seeCost = useCanSeeCost()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const items = await fetchAllDrugs(params)
      if (items.length === 0) {
        toast.info('Không có hàng hóa nào để xuất')
        return
      }
      downloadDrugsCsv(items, categories, units, seeCost)
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant='outline' size='sm' onClick={run} disabled={busy}>
      {busy ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
    </Button>
  )
}
