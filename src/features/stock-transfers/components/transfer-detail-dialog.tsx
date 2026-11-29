import type { StockTransferDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useUserLookup } from '@/api/hooks/use-users'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { ExpiryBadge } from '@/components/expiry-badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TransferStatusBadge } from './transfer-status-badge'
import { useTransfersContext } from './transfers-provider'
import { useTransferLineInfo } from './use-transfer-line-info'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  transfer: StockTransferDetail
}

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

type Step = { label: string; at?: string; by?: string; done: boolean }

/**
 * Timeline 3 mốc tạo → duyệt → nhận: thứ làm phiếu có giá trị khi đối chiếu
 * (ai duyệt, lúc nào, ai nhận). Phiếu huỷ thêm mốc cuối.
 * Hợp đồng chưa lưu người nhận (không có receivedBy) nên mốc nhận chỉ có thời điểm.
 */
function buildSteps(t: StockTransferDetail, who: (id?: string) => string): Step[] {
  // Chế độ BE: tên người thao tác từng bước có sẵn trên phiếu; thêm mốc huỷ kèm lý do.
  if (isRealDomain('stock-transfer')) {
    const be: Step[] = [
      { label: 'Tạo phiếu', at: t.requestedAt, by: t.createdByName, done: true },
      { label: 'Gửi hàng', at: t.approvedAt, by: t.shippedByName, done: !!t.approvedAt },
      { label: 'Nhận hàng', at: t.receivedAt, by: t.receivedByName, done: !!t.receivedAt },
    ]
    if (t.cancelledAt) {
      be.push({ label: 'Huỷ phiếu', at: t.cancelledAt, by: t.cancelledByName, done: true })
    }
    return be
  }
  const steps: Step[] = [
    { label: 'Tạo phiếu', at: t.requestedAt, by: who(t.createdBy), done: true },
    { label: 'Duyệt và xuất kho', at: t.approvedAt, by: who(t.approvedBy), done: !!t.approvedAt },
    { label: 'Nhận hàng', at: t.receivedAt, done: !!t.receivedAt },
  ]
  return steps
}

export function TransferDetailDialog({ open, onOpenChange, transfer }: Props) {
  const { branchName } = useTransfersContext()
  const { data: users } = useUserLookup()
  const info = useTransferLineInfo()

  // Tên thật lấy từ GET /user. Vai không phải owner/manager chỉ nhận chính mình,
  // nên id lạ vẫn rơi về nhãn chung thay vì để trống.
  const who = (id?: string) =>
    !id ? '' : (users?.find((u) => u.id === id)?.fullName ?? `Nhân viên ${id}`)

  const showVariance = transfer.status === 'received'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle className='flex items-center gap-2'>
            Phiếu {transfer.code}
            <TransferStatusBadge status={transfer.status} />
            <DqgLockedBadge doc={transfer} />
          </DialogTitle>
          <DialogDescription>
            {branchName(transfer.fromBranchId)} → {branchName(transfer.toBranchId)}
            {transfer.note ? ` · ${transfer.note}` : ''}
          </DialogDescription>
        </DialogHeader>

        <ol className='grid gap-3 sm:grid-cols-3'>
          {buildSteps(transfer, who).map((s) => (
            <li
              key={s.label}
              className={cn(
                'rounded-md border p-3 text-sm',
                s.done ? 'border-emerald-500/30' : 'text-muted-foreground border-dashed'
              )}
            >
              <div className='font-medium'>{s.label}</div>
              {s.done && s.at ? (
                <>
                  <div>{formatDateTime(s.at)}</div>
                  {s.by && <div className='text-muted-foreground'>{s.by}</div>}
                </>
              ) : (
                <div>Chưa thực hiện</div>
              )}
            </li>
          ))}
        </ol>
        {transfer.status === 'cancelled' && (
          <p className='text-muted-foreground text-sm'>
            Phiếu đã bị huỷ.
            {transfer.cancelReason ? ` Lý do: ${transfer.cancelReason}` : ''}
          </p>
        )}

        <div className='max-h-[40vh] overflow-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead>HSD</TableHead>
                <TableHead className='text-end'>Xuất</TableHead>
                {showVariance && <TableHead className='text-end'>Nhận</TableHead>}
                {showVariance && <TableHead>Lý do lệch</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfer.lines.map((l) => {
                const meta = info(l)
                return (
                  <TableRow key={l.id}>
                    <TableCell className='font-medium'>{meta.drugName}</TableCell>
                    <TableCell>{formatLotNumber(meta.lotNumber)}</TableCell>
                    <TableCell>
                      {meta.expDate && !isNoExpiry(meta.expDate) ? (
                        <div className='space-y-1'>
                          <div>{formatIsoDate(meta.expDate)}</div>
                          <ExpiryBadge expDate={meta.expDate} />
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className='text-end'>
                      {l.qtyInBase.toLocaleString('vi-VN')}
                    </TableCell>
                    {showVariance && (
                      <TableCell
                        className={cn(
                          'text-end',
                          l.qtyReceived !== l.qtyInBase && 'text-destructive font-medium'
                        )}
                      >
                        {(l.qtyReceived ?? 0).toLocaleString('vi-VN')}
                      </TableCell>
                    )}
                    {showVariance && <TableCell>{l.varianceReason || '—'}</TableCell>}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
