import { Link } from '@tanstack/react-router'
import type { DqgDocType } from '@/api/contract'
import { useDqgTransactions } from '@/api/hooks/use-dqg'
import { DqgCopyCode } from '@/components/dqg-copy-code'
import { DqgTxActions } from '@/components/dqg-tx-actions'
import { DqgTxStatusBadge } from '@/components/dqg-tx-status-badge'

type Props = {
  docType: DqgDocType
  docId: string
}

/**
 * Trạng thái liên thông CSDL Dược Quốc gia của một chứng từ, nhúng vào chi tiết
 * phiếu nhập / hoá đơn / kiểm kê. Mã giao dịch hiện ngay trên chứng từ (copy
 * được) để đối chiếu với cổng DQG khi có tranh chấp.
 */
export function DqgStatusBlock({ docType, docId }: Props) {
  const { data, isLoading } = useDqgTransactions(
    { docType, docId },
    { pollWhilePending: true }
  )
  const tx = data?.items[0]

  return (
    <section className='space-y-2 rounded-md border p-3 text-sm'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='font-semibold'>Liên thông CSDL Dược Quốc gia</h3>
        {tx && <DqgTxStatusBadge status={tx.status} />}
      </div>
      {isLoading ? (
        <p className='text-muted-foreground'>Đang tải...</p>
      ) : !tx ? (
        <p className='text-muted-foreground'>
          Chưa có bản ghi liên thông (chứng từ chưa xác nhận hoặc chưa thuộc diện phải gửi).
        </p>
      ) : (
        <>
          <div>
            <span className='text-muted-foreground'>Mã giao dịch DQG: </span>
            <DqgCopyCode value={tx.transactionId} />
          </div>
          {tx.messages.length > 0 && (
            <ul className='text-destructive list-disc ps-5'>
              {tx.messages.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <DqgTxActions tx={tx} />
            <Link to='/dqg-queue' className='text-primary text-xs underline-offset-4 hover:underline'>
              Mở nhật ký liên thông
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
