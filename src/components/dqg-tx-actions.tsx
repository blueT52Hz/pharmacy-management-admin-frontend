import { useState } from 'react'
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
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  tx: DqgTransaction
  /** Có = hiện nút "Xem chi tiết" cho bản ghi đã hoàn tất. */
  onViewDetail?: () => void
}

/**
 * Nút thao tác theo trạng thái. Nguyên tắc "một chứng từ gửi đúng một lần":
 * "Tra trạng thái" luôn là nút CHÍNH khi bản ghi đã từng gửi; "Gửi lại" là nút
 * PHỤ, chỉ hiện khi `rejected`, và đi qua hộp xác nhận. Chỉ người có `dqg:write` được
 * ghi (khớp handler); vai khác không thấy nút nào ngoài "Xem chi tiết".
 */
export function DqgTxActions({ tx, onViewDetail }: Props) {
  const canWrite = useCan('dqg:write')
  const send = useSendDqgTransaction()
  const check = useCheckDqgTransaction()
  const [confirmResend, setConfirmResend] = useState(false)
  const navigate = useNavigate()
  const goToConnections = () => navigate({ to: '/dqg-connections' })

  const doCheck = () =>
    check.mutate(tx.id, {
      onSuccess: (r) => toast.success(`Trạng thái: ${DQG_TX_STATUS_LABELS[r.status]}`),
      onError: (e) => reportDqgError(e, 'Không tra được trạng thái'),
    })

  const doSend = (resend: boolean) =>
    send.mutate(tx.id, {
      onSuccess: () => {
        toast.success(resend ? 'Đã gửi lại chứng từ' : 'Đã gửi chứng từ lên DQG')
        setConfirmResend(false)
      },
      onError: (e) => {
        setConfirmResend(false)
        reportDqgError(e, 'Không gửi được chứng từ', { onGoToConnections: goToConnections })
      },
    })

  const detailButton = onViewDetail && (
    <Button size='sm' variant='ghost' onClick={onViewDetail}>
      Xem chi tiết
    </Button>
  )

  if (!canWrite) return <div className='flex gap-2'>{detailButton}</div>

  const checkButton = (
    <Button size='sm' onClick={doCheck} disabled={check.isPending}>
      {check.isPending ? 'Đang tra...' : 'Tra trạng thái'}
    </Button>
  )

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {tx.status === 'not_sent' && (
        <Button size='sm' onClick={() => doSend(false)} disabled={send.isPending}>
          {send.isPending ? 'Đang gửi...' : 'Gửi'}
        </Button>
      )}
      {(tx.status === 'accepted' ||
        tx.status === 'processing' ||
        tx.status === 'rejected' ||
        tx.status === 'error') &&
        checkButton}
      {tx.status === 'rejected' && (
        <Button
          size='sm'
          variant='outline'
          onClick={() => setConfirmResend(true)}
          disabled={send.isPending}
        >
          Gửi lại
        </Button>
      )}
      {detailButton}

      <ConfirmDialog
        open={confirmResend}
        onOpenChange={setConfirmResend}
        title={`Gửi lại chứng từ ${tx.docCode}?`}
        confirmText='Vẫn gửi lại'
        isLoading={send.isPending}
        handleConfirm={() => doSend(true)}
        desc={
          <div className='space-y-2 text-sm'>
            <p>
              CSDL Dược Quốc gia không có API xoá chứng từ. Nếu bản gửi trước đã
              được tiếp nhận, gửi lại sẽ tạo bản trùng, và bạn phải vào cổng web
              DQG xoá bản trùng bằng tay (cổng web có chức năng Huỷ/Xoá phiếu).
            </p>
            <p className='font-medium'>Hãy tra trạng thái trước khi gửi lại.</p>
          </div>
        }
      />
    </div>
  )
}
