import { DQG_LOCKED_TOOLTIP, isDqgLocked } from '@/api/contract'
import { Badge } from '@/components/ui/badge'

/** Nhãn "Đã gửi CSDL Dược" cạnh trạng thái chứng từ (BE `dqgLocked`); không hiện nếu chưa gửi. */
export function DqgLockedBadge({ doc }: { doc: { dqgLocked?: boolean | null } | null | undefined }) {
  if (!isDqgLocked(doc)) return null
  return (
    <Badge
      variant='outline'
      title={DQG_LOCKED_TOOLTIP}
      className='border-sky-500/25 bg-sky-500/10 text-sky-700 whitespace-nowrap dark:text-sky-400'
    >
      Đã gửi CSDL Dược
    </Badge>
  )
}
