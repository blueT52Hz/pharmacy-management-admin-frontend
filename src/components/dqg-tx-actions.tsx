import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import {
  DQG_TX_STATUS_LABELS,
  type DqgTransaction,
} from '@/api/contract'
import { useCheckDqgTransaction, useSendDqgTransaction } from '@/api/hooks/use-dqg'
import { reportDqgError } from '@/lib/dqg-action-error'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

type Props = {
  tx: DqgTransaction
  /** Có = hiện nút "Xem chi tiết" cho bản ghi đã hoàn tất. */
  onViewDetail?: () => void
  /** Dùng trong bảng: ô nút Gửi/Kiểm tra có độ rộng cố định để "Xem chi tiết" thẳng hàng mọi dòng. */
  aligned?: boolean
}

/**
 * Nút thao tác theo trạng thái: "Gửi" khi `not_sent` / `rejected` / `error` (cần `dqg:send`),
 * "Kiểm tra" khi `accepted` / `processing` (cũng cần `dqg:send`). Phiếu `skipped` (ngoài phạm vi liên thông) không gửi được ở mọi quyền. Gửi do người dùng bấm, không có gửi tự động.
 */
export function DqgTxActions({ tx, onViewDetail, aligned = false }: Props) {
  const canSend = useCan('dqg:send')
  const send = useSendDqgTransaction()
  const check = useCheckDqgTransaction()
  const navigate = useNavigate()
  const goToConnections = () => navigate({ to: '/dqg-connections' })

  const doCheck = () =>
    check.mutate(tx.id, {
      onSuccess: (r) => toast.success(`Trạng thái: ${DQG_TX_STATUS_LABELS[r.status]}`),
      onError: (e) => reportDqgError(e, 'Không kiểm tra được trạng thái'),
    })

  const doSend = () =>
    send.mutate(tx.id, {
      onSuccess: () => toast.success(`Đã gửi phiếu ${tx.docCode} lên DQG`),
      onError: (e) =>
        reportDqgError(e, 'Không gửi được phiếu', { onGoToConnections: goToConnections }),
    })

  const sendable = tx.status === 'not_sent' || tx.status === 'rejected' || tx.status === 'error'
  const checkable = tx.status === 'accepted' || tx.status === 'processing'

  const primary = (
    <>
      {canSend && sendable && (
        <Button size='sm' onClick={doSend} disabled={send.isPending}>
          {send.isPending ? 'Đang gửi...' : 'Gửi'}
        </Button>
      )}
      {canSend && checkable && (
        <Button size='sm' onClick={doCheck} disabled={check.isPending}>
          {check.isPending ? 'Đang kiểm tra...' : 'Kiểm tra'}
        </Button>
      )}
    </>
  )
  const detail = onViewDetail && (
    <Button size='sm' variant='ghost' onClick={onViewDetail}>
      Xem chi tiết
    </Button>
  )

  if (aligned) {
    return (
      <div className='flex items-center justify-end gap-2'>
        <div className='flex w-36 shrink-0 justify-end'>{primary}</div>
        {detail}
      </div>
    )
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {primary}
      {detail}
    </div>
  )
}
