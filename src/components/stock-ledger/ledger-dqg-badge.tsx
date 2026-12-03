import type { LedgerDocumentRow } from '@/api/adapters/be-stock-ledger-adapter'
import { LEDGER_DQG_STATUS_LABELS, type LedgerDqgStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

/** Cùng bảng màu với `DqgTxStatusBadge` (Nhật ký liên thông): xanh = xong, đỏ = lỗi, vàng = chưa gửi, tím = đang xử lý. */
const STATUS_CLASS: Record<LedgerDqgStatus, string> = {
  SENT: 'border-green-500/60 text-green-700 dark:text-green-400',
  SENDING: 'border-violet-500/60 text-violet-700 dark:text-violet-400',
  PENDING:
    'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  ERROR: 'border-destructive/60 text-destructive',
  OUT_OF_SCOPE: 'border-dashed text-muted-foreground',
  BEFORE_CONNECTION: 'border-dashed text-muted-foreground',
  DISCONNECTED: 'border-orange-500/60 text-orange-700 dark:text-orange-400',
}

const OUT_OF_SCOPE_HINT =
  'Phiếu toàn hàng hoá/không có dòng hợp lệ để gửi CSDL Dược'
const HINTS: Partial<Record<LedgerDqgStatus, string>> = {
  OUT_OF_SCOPE: OUT_OF_SCOPE_HINT,
  BEFORE_CONNECTION:
    'Phiếu phát sinh trước khi chi nhánh kết nối CSDL Dược nên không gửi',
  DISCONNECTED:
    'Chi nhánh đã ngắt kết nối CSDL Dược, các lượt chưa gửi xong sẽ không được gửi',
}

/**
 * Cột "Liên thông CSDL" của sổ kho: trạng thái gộp của phiếu. Phiếu có nhiều lượt gửi (vd. kiểm kê + hao hụt, bán + trả)
 * hiện thêm "x/y lượt đã gửi". `dqg` null (chi nhánh chưa liên thông / chưa có lượt gửi) → "—".
 */
export function LedgerDqgBadge({ dqg }: { dqg: LedgerDocumentRow['dqg'] }) {
  if (!dqg) return <span className='text-muted-foreground'>—</span>
  const status = dqg.status as LedgerDqgStatus
  const label = LEDGER_DQG_STATUS_LABELS[status] ?? dqg.status
  const hint = HINTS[status]
  const badge = (
    <Badge
      variant='outline'
      className={cn(STATUS_CLASS[status] ?? 'text-muted-foreground')}
      // Có giải thích → focus được bằng bàn phím để tooltip hiện (không chỉ rê chuột).
      tabIndex={hint ? 0 : undefined}
    >
      {label}
    </Badge>
  )
  return (
    <div className='flex flex-col items-start gap-0.5'>
      {hint ? (
        <Tooltip>
          <TooltipTrigger asChild>{badge}</TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : (
        badge
      )}
      {dqg.total > 1 && (
        <span className='text-xs text-muted-foreground'>
          {dqg.sent}/{dqg.total} lượt đã gửi
        </span>
      )}
    </div>
  )
}
