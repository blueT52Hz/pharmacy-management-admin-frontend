import { DQG_LOCKED_TOOLTIP, isDqgLocked } from '@/api/contract'
import { Badge } from '@/components/ui/badge'

type Doc = { dqgLocked?: boolean | null; dqgSendState?: 'pending' | 'failed' | null }

/**
 * Nhãn liên thông CSDL Dược cạnh trạng thái chứng từ:
 * "Đã gửi CSDL Dược" (BE `dqgLocked`), "Chờ gửi CSDL Dược" (`dqgSendState = pending`),
 * "Gửi CSDL Dược lỗi" (`failed`). Có thể hiện 2 nhãn cùng lúc (vd. hoá đơn đã gửi, phần trả đang chờ).
 * Chỉ là thông tin, KHÔNG ảnh hưởng logic khoá sửa/huỷ (vẫn theo `dqgLocked`).
 */
export function DqgLockedBadge({ doc }: { doc: Doc | null | undefined }) {
  const locked = isDqgLocked(doc)
  const state = doc?.dqgSendState
  if (!locked && !state) return null
  return (
    <>
      {locked && (
        <Badge
          variant='outline'
          title={DQG_LOCKED_TOOLTIP}
          className='border-sky-500/25 bg-sky-500/10 text-sky-700 whitespace-nowrap dark:text-sky-400'
        >
          Đã gửi CSDL Dược
        </Badge>
      )}
      {state === 'pending' && (
        <Badge
          variant='outline'
          title='Phiếu liên thông đã lập, chưa gửi lên CSDL Dược. Gửi ở màn Nhật ký liên thông.'
          className='border-amber-500/60 bg-amber-500/10 text-amber-700 whitespace-nowrap dark:text-amber-400'
        >
          Chờ gửi CSDL Dược
        </Badge>
      )}
      {state === 'failed' && (
        <Badge
          variant='outline'
          title='CSDL Dược từ chối hoặc lỗi khi gửi. Xem lý do ở màn Nhật ký liên thông.'
          className='border-destructive/40 bg-destructive/10 text-destructive whitespace-nowrap'
        >
          Gửi CSDL Dược lỗi
        </Badge>
      )}
    </>
  )
}
