import { GOODS_RECEIPT_STATUS_LABELS, type GoodsReceiptStatus } from '@/api/contract'
import { cn } from '@/lib/utils'

const CLASS: Record<GoodsReceiptStatus, string> = {
  draft: 'bg-muted text-muted-foreground border-border',
  confirmed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
}

/** Pill trạng thái phiếu nhập (KiotViet): Phiếu tạm · Đã nhập hàng · Đã hủy. */
export function GoodsReceiptStatusBadge({ status }: { status: GoodsReceiptStatus }) {
  return (
    <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', CLASS[status])}>
      {GOODS_RECEIPT_STATUS_LABELS[status]}
    </span>
  )
}
