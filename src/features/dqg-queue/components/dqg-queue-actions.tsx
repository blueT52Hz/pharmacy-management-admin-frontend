import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CheckCheck, RefreshCw, Send } from 'lucide-react'
import { toast } from 'sonner'
import {
  useCheckDqgBatch,
  useDqgTransactions,
  useScanDqgTransactions,
  useSendDqgBatch,
  KEY_TRANSACTIONS,
  KEY_STATUS,
} from '@/api/hooks/use-dqg'
import { useQueryClient } from '@tanstack/react-query'
import { useCan } from '@/hooks/use-can'
import { reportDqgError } from '@/lib/dqg-action-error'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DqgSendResultDialog, type SendSummary } from './dqg-send-result-dialog'

type Props = {
  /** Chi nhánh đang lọc; không có = mọi chi nhánh được xem. */
  branchId?: string
  selectedIds: string[]
  onSent: () => void
}

/** Thanh công cụ gửi: Gửi đã chọn, Gửi tất cả chưa gửi, Kiểm tra tất cả đang chờ, Làm mới. */
export function DqgQueueActions({ branchId, selectedIds, onSent }: Props) {
  const canWrite = useCan('dqg:write')
  const canRead = useCan('dqg:read')
  const canScan = useCan('dqg:connect')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const goToConnections = () => navigate({ to: '/dqg-connections' })

  const sendBatch = useSendDqgBatch()
  const checkBatch = useCheckDqgBatch()
  const scan = useScanDqgTransactions()
  const [confirmAll, setConfirmAll] = useState(false)
  const [summary, setSummary] = useState<SendSummary>()

  // Số phiếu chưa gửi (theo chi nhánh đang lọc) để nêu trong hộp xác nhận.
  const unsent = useDqgTransactions(
    { status: 'not_sent', branchId, page: 1, limit: 1 },
  )
  const unsentCount = unsent.data?.total ?? 0

  const doSend = (ids?: string[]) =>
    sendBatch.mutate(ids ? { ids } : { branchId }, {
      onSuccess: (r) => {
        setConfirmAll(false)
        onSent()
        if (r.skipped.length > 0) {
          toast.warning(`Đã gửi ${r.sent} phiếu, bỏ qua ${r.skipped.length} phiếu`)
          setSummary({ sent: r.sent, skipped: r.skipped })
        } else {
          toast.success(`Đã gửi ${r.sent} phiếu lên DQG`)
        }
      },
      onError: (e) => {
        setConfirmAll(false)
        reportDqgError(e, 'Không gửi được phiếu', { onGoToConnections: goToConnections })
      },
    })

  const doCheckAll = () =>
    checkBatch.mutate(
      { branchId },
      {
        onSuccess: (r) => toast.success(`Đã kiểm tra ${r.checked} phiếu đang chờ`),
        onError: (e) => reportDqgError(e, 'Không kiểm tra được phiếu đang chờ'),
      }
    )

  // Không có quyền scan thì chỉ tải lại danh sách.
  const doRefresh = () => {
    const reload = () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: KEY_TRANSACTIONS }),
        qc.invalidateQueries({ queryKey: KEY_STATUS }),
      ])
    if (!canScan) {
      void reload()
      return
    }
    scan.mutate(undefined, {
      onSuccess: () => toast.success('Đã làm mới danh sách phiếu'),
      onError: (e) => toast.error(getApiError(e)?.message ?? 'Không làm mới được danh sách'),
    })
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {canWrite && (
        <>
          <Button
            size='sm'
            variant='outline'
            disabled={selectedIds.length === 0 || sendBatch.isPending}
            onClick={() => doSend(selectedIds)}
          >
            <Send className='size-4' /> Gửi đã chọn{selectedIds.length ? ` (${selectedIds.length})` : ''}
          </Button>
          <Button
            size='sm'
            disabled={unsentCount === 0 || sendBatch.isPending}
            onClick={() => setConfirmAll(true)}
          >
            <Send className='size-4' /> Gửi tất cả phiếu chưa gửi
          </Button>
        </>
      )}
      {canRead && (
        <Button size='sm' variant='outline' disabled={checkBatch.isPending} onClick={doCheckAll}>
          <CheckCheck className='size-4' />{' '}
          {checkBatch.isPending ? 'Đang kiểm tra...' : 'Kiểm tra tất cả phiếu đang chờ'}
        </Button>
      )}
      <Button size='sm' variant='outline' disabled={scan.isPending} onClick={doRefresh}>
        <RefreshCw className={scan.isPending ? 'size-4 animate-spin' : 'size-4'} />{' '}
        {scan.isPending ? 'Đang làm mới...' : 'Làm mới'}
      </Button>

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={`Gửi ${unsentCount} phiếu chưa gửi?`}
        confirmText='Gửi tất cả'
        isLoading={sendBatch.isPending}
        handleConfirm={() => doSend()}
        desc={
          <p className='text-sm'>
            Sẽ gửi {unsentCount} phiếu chưa gửi{branchId ? ' của chi nhánh đang lọc' : ' của mọi chi nhánh'} lên
            CSDL Dược Quốc gia theo thứ tự. Phiếu chưa đủ điều kiện sẽ được bỏ qua kèm lý do.
          </p>
        }
      />
      <DqgSendResultDialog summary={summary} onClose={() => setSummary(undefined)} />
    </div>
  )
}
