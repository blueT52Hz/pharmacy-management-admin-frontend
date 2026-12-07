import { DQG_DOC_TYPE_LABELS } from '@/api/contract'
import { useDqgTransaction } from '@/api/hooks/use-dqg'
import { DqgCopyCode } from '@/components/dqg-copy-code'
import { DqgDocLink } from '@/components/dqg-doc-link'
import { DqgTxActions } from '@/components/dqg-tx-actions'
import { DqgTxStatusBadge } from '@/components/dqg-tx-status-badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { DqgPayloadBlock } from './dqg-payload-block'
import { DqgTxTimeline } from './dqg-tx-timeline'

type Props = {
  /** Có id = mở. */
  id?: string
  onOpenChange: (open: boolean) => void
}

/** Chi tiết một bản ghi liên thông: timeline, lỗi từ DQG, payload (giới hạn quyền). */
export function DqgQueueDetailDialog({ id, onOpenChange }: Props) {
  const { data: tx, isLoading } = useDqgTransaction(id)

  return (
    <Dialog open={!!id} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle className='flex items-center gap-2'>
            {tx ? (
              <span>
                {DQG_DOC_TYPE_LABELS[tx.docType]} <DqgDocLink tx={tx} onNavigate={() => onOpenChange(false)} />
              </span>
            ) : (
              'Chi tiết liên thông'
            )}
            {tx && <DqgTxStatusBadge status={tx.status} />}
          </DialogTitle>
          <DialogDescription>
            Theo dõi chứng từ này trên CSDL Dược Quốc gia.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !tx ? (
          <Skeleton className='h-40 w-full' />
        ) : (
          <div className='space-y-5'>
            {tx.status !== 'skipped' && (
              <div className='text-sm'>
                <span className='text-muted-foreground'>Mã giao dịch DQG: </span>
                <DqgCopyCode value={tx.transactionId} />
              </div>
            )}

            <DqgTxTimeline tx={tx} />

            {tx.messages.length > 0 && (
              <section className='space-y-1'>
                <h3 className='text-destructive text-sm font-semibold'>
                  {tx.status === 'rejected' ? 'Lý do từ chối (nguyên văn từ DQG)' : 'Thông điệp từ DQG'}
                </h3>
                <ul className='list-disc space-y-0.5 ps-5 text-sm break-words'>
                  {tx.messages.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </section>
            )}

            {tx.warnings.length > 0 && (
              <section className='space-y-1'>
                <h3 className='text-sm font-semibold text-amber-700 dark:text-amber-400'>
                  Dòng không gửi lên CSDL Dược
                </h3>
                <ul className='list-disc space-y-0.5 ps-5 text-sm break-words'>
                  {tx.warnings.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </section>
            )}

            {tx.status !== 'skipped' && <DqgPayloadBlock payload={tx.payloadSnapshot} />}

            <DqgTxActions tx={tx} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
