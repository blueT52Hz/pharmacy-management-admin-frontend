import type { ReactNode } from 'react'
import type { StockBatchRow } from '@/api/contract'
import { useStockBatch } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import { formatDateTime, formatIsoDate, formatMoney } from '@/lib/format-display'
import { useCan } from '@/hooks/use-can'
import { ExpiryBadge } from '@/components/expiry-badge'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { BatchActionHandlers } from './stock-batch-row-actions'

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className='space-y-0.5'>
    <dt className='text-muted-foreground text-xs'>{label}</dt>
    <dd className='text-sm'>{children}</dd>
  </div>
)

type Props = {
  /** Dòng đang xem (dùng hiển thị tạm trong lúc tải chi tiết). */
  row: StockBatchRow
  onOpenChange: (open: boolean) => void
} & Pick<BatchActionHandlers, 'onStatus' | 'onRecall'>

/** Chi tiết 1 lô BE: thông tin, trạng thái khoá, sổ kho của lô và nút đổi trạng thái. */
export function StockBatchDetailDialog({ row, onOpenChange, onStatus, onRecall }: Props) {
  const canBlock = useCan('stock-batch:block')
  const { data } = useStockBatch(row.be?.batchId)
  // Chưa tải xong thì dùng dòng bảng (cùng nội dung).
  const r = data ?? row
  const be = r.be
  const status = be?.status ?? 'AVAILABLE'

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>
            {r.drugName} — lô {formatLotNumber(r.lot.lotNumber)}
          </DialogTitle>
          <DialogDescription className='font-mono'>{r.drugCode}</DialogDescription>
        </DialogHeader>

        <div className='max-h-[70vh] space-y-4 overflow-auto pe-1'>
          <dl className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
            <Field label='Trạng thái'>
              {be ? (
                <BatchStatusBadge
                  status={be.status}
                  reason={be.blockedReason}
                  blockedAt={be.blockedAt}
                  blockedByName={be.blockedByName}
                />
              ) : (
                '—'
              )}
            </Field>
            <Field label='NSX'>{formatIsoDate(r.lot.mfgDate)}</Field>
            <Field label='HSD'>
              <div className='flex items-center gap-2'>
                {formatIsoDate(r.lot.expDate)}
                <ExpiryBadge expDate={r.lot.expDate} />
              </div>
            </Field>
            <Field label='Tồn thực'>
              {r.qtyOnHand.toLocaleString('vi-VN')} {r.baseUnitName.toLowerCase()}
            </Field>
            <Field label='Đang giữ'>{(be?.reservedQty ?? 0).toLocaleString('vi-VN')}</Field>
            <Field label='Khả dụng'>{(be?.availableQty ?? 0).toLocaleString('vi-VN')}</Field>
            <Field label='Giá nhập/đv gốc'>{be ? formatMoney(be.importPrice) : '—'}</Field>
            <Field label='Nhà cung cấp'>{be?.supplierName ?? '—'}</Field>
          </dl>

          {be && status !== 'AVAILABLE' && (
            <div className='bg-muted/50 space-y-1 rounded-md border p-3 text-sm'>
              <div>Lý do khoá: {be.blockedReason ?? '—'}</div>
              <div className='text-muted-foreground text-xs'>
                {be.blockedByName ?? '—'}
                {be.blockedAt ? ` · ${formatDateTime(be.blockedAt)}` : ''}
              </div>
            </div>
          )}

          {canBlock && be && (
            <div className='flex flex-wrap gap-2'>
              {status !== 'QUARANTINE' && (
                <Button size='sm' variant='outline' onClick={() => onStatus(r, 'QUARANTINE')}>Cách ly</Button>
              )}
              {status !== 'RECALLED' && (
                <Button size='sm' variant='outline' onClick={() => onStatus(r, 'RECALLED')}>Thu hồi</Button>
              )}
              {status !== 'AVAILABLE' && (
                <Button size='sm' variant='outline' onClick={() => onStatus(r, 'AVAILABLE')}>Mở khoá</Button>
              )}
              <Button size='sm' variant='outline' onClick={() => onRecall(r)}>Thu hồi theo số lô…</Button>
            </div>
          )}

          {be && (
            <div className='space-y-2'>
              <h4 className='text-sm font-medium'>Sổ kho của lô</h4>
              <StockMovementsList batchId={be.batchId} hideProduct hideLot />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
