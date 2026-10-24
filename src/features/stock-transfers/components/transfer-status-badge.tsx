import { TRANSFER_STATUS_LABELS, type TransferStatus } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/** Màu có nghĩa: chờ duyệt vàng, đang chuyển xanh dương, đã nhận xanh lá. */
const STATUS_CLASS: Record<TransferStatus, string> = {
  draft: 'bg-muted/50 text-muted-foreground',
  pending: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
  in_transit: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400',
  received:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-muted text-muted-foreground line-through',
}

/** BE không có nháp/chờ duyệt: `pending` là phiếu đã tạo, chờ kho gửi bấm Gửi hàng. */
export function statusLabel(status: TransferStatus): string {
  return status === 'pending' && isRealDomain('stock-transfer')
    ? 'Chờ gửi hàng'
    : TRANSFER_STATUS_LABELS[status]
}

export function TransferStatusBadge({ status }: { status: TransferStatus }) {
  return (
    <Badge variant='outline' className={cn(STATUS_CLASS[status])}>
      {statusLabel(status)}
    </Badge>
  )
}
