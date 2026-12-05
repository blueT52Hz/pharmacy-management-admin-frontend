import { useState } from 'react'
import type { Column } from '@tanstack/react-table'
import { FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useCanSeeCost } from '@/hooks/use-can'
import type { DrugListItem, DrugListSummary } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import type { ProductListRequest } from '@/api/adapters/product-list-params'
import { EXPORT_MAX_ROWS, fetchAllProductPages, type ProductListScreen } from '@/api/hooks/use-product-list'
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
export function DrugsSummaryRow({ columns, summary, real }: {
  columns: Column<DrugListItem>[]
  summary: DrugListSummary
  /** Tổng từ BE (`/stock/branch-products`) — không đánh dấu minh hoạ. */
  real?: boolean
}) {
  return (
    <TableRow className='bg-muted/50 hover:bg-muted/50 font-semibold'>
      {columns.map((col) => {
        const get = SUMMARY_VALUE[col.id]
        return (
          <TableCell key={col.id} className={cn(col.columnDef.meta?.className, 'tabular-nums')}>
            {/* Chế độ BE: tổng tồn cộng từ tồn minh hoạ → đỏ gạch ngang. */}
            {get ? <BeMissingIf field={col.id} real={real}>{get(summary).toLocaleString('vi-VN')}</BeMissingIf> : null}
          </TableCell>
        )
      })}
    </TableRow>
  )
}

/**
 * "Xuất file" khi chưa chọn hàng nào: xuất toàn bộ kết quả đang lọc/sắp xếp — gọi lặp trang 100 dòng (BE giới hạn),
 * tối đa EXPORT_MAX_ROWS dòng; báo tiến độ và cảnh báo khi kết quả lọc nhiều hơn trần.
 */
export function DrugsExportAllButton({ screen, params, branchId, disabled }: {
  screen: ProductListScreen
  params: Omit<ProductListRequest, 'page' | 'pageSize'>
  branchId: string | null
  disabled?: boolean
}) {
  const { data: categories } = useDrugCategories()
  const { data: units } = useUnits()
  const seeCost = useCanSeeCost()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    const toastId = toast.loading('Đang tải dữ liệu xuất file…')
    try {
      const res = await fetchAllProductPages(screen, params, branchId, {
        onProgress: (loaded, total) =>
          toast.loading(`Đang tải ${loaded.toLocaleString('vi-VN')}/${Math.min(total, EXPORT_MAX_ROWS).toLocaleString('vi-VN')} hàng…`, { id: toastId }),
      })
      if (res.items.length === 0) {
        toast.info('Không có hàng hóa nào để xuất', { id: toastId })
        return
      }
      downloadDrugsCsv(res.items, categories, units, seeCost, { stock: screen === 'branch' })
      if (res.truncated) {
        toast.warning(
          `Chỉ xuất ${EXPORT_MAX_ROWS.toLocaleString('vi-VN')}/${res.total.toLocaleString('vi-VN')} hàng đầu tiên - hãy lọc hẹp hơn để xuất phần còn lại`,
          { id: toastId }
        )
      } else {
        toast.success(`Đã xuất ${res.items.length.toLocaleString('vi-VN')} hàng`, { id: toastId })
      }
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại', { id: toastId })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant='outline' size='sm' data-tour='products-export' onClick={run} disabled={busy || disabled}>
      {busy ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
    </Button>
  )
}
