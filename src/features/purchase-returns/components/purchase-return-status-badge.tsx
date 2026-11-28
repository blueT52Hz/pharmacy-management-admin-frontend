import { PURCHASE_RETURN_STATUS_LABELS, type PurchaseReturnStatus } from '@/api/contract'
import { cn } from '@/lib/utils'

const CLASS: Record<PurchaseReturnStatus, string> = {
  draft: 'bg-muted text-muted-foreground border-border',
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
}

/** Pill trạng thái phiếu trả hàng nhập (KiotViet): Phiếu tạm · Đã trả hàng · Đã huỷ. */
export function PurchaseReturnStatusBadge({ status }: { status: PurchaseReturnStatus }) {
  return (
    <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap', CLASS[status])}>
      {PURCHASE_RETURN_STATUS_LABELS[status]}
    </span>
  )
}
