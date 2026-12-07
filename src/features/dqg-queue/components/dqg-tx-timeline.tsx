import { Check, Circle } from 'lucide-react'
import type { DqgTransaction, DqgTxStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { formatDateTime } from './dqg-queue-columns'

/** Mức đã đạt của từng trạng thái: chưa gửi → tiếp nhận → đang xử lý → kết thúc. */
const REACHED: Record<DqgTxStatus, number> = {
  not_sent: 0,
  skipped: 0,
  accepted: 1,
  processing: 2,
  completed: 3,
  rejected: 3,
  error: 3,
}

const END_LABEL: Partial<Record<DqgTxStatus, string>> = {
  skipped: 'Ngoài phạm vi liên thông',
  completed: 'Hoàn tất',
  rejected: 'Bị từ chối',
  error: 'Lỗi hệ thống',
}

export function DqgTxTimeline({ tx }: { tx: DqgTransaction }) {
  // Phiếu ngoài phạm vi liên thông không đi qua các bước gửi nên chỉ nêu đúng một dòng, không dựng tiến trình.
  if (tx.status === 'skipped') {
    return (
      <p className='text-muted-foreground flex items-center gap-2 text-sm'>
        <Circle className='size-4' />
        Không có dòng nào của phiếu gửi được lên CSDL Dược nên nằm ngoài phạm vi liên thông.
      </p>
    )
  }
  const reached = REACHED[tx.status]
  const steps = [
    { label: 'Chưa gửi', at: undefined },
    { label: 'Đã tiếp nhận', at: tx.sentAt },
    { label: 'Đang xử lý', at: undefined },
    { label: END_LABEL[tx.status] ?? 'Kết thúc', at: undefined },
  ]

  return (
    <div className='space-y-2'>
      <ol className='space-y-2'>
        {steps.map((s, i) => {
          const done = i <= reached
          return (
            <li key={s.label} className='flex items-center gap-2 text-sm'>
              {done ? (
                <Check className='size-4 text-green-600' />
              ) : (
                <Circle className='text-muted-foreground size-4' />
              )}
              <span className={cn(!done && 'text-muted-foreground')}>{s.label}</span>
              {s.at && (
                <span className='text-muted-foreground text-xs'>{formatDateTime(s.at)}</span>
              )}
            </li>
          )
        })}
      </ol>
      <p className='text-muted-foreground text-xs'>
        Tra lần cuối:{' '}
        {tx.lastCheckedAt ? formatDateTime(tx.lastCheckedAt) : 'chưa tra'}
      </p>
    </div>
  )
}
