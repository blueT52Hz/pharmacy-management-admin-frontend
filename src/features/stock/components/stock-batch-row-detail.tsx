import type { ReactNode } from 'react'
import type { StockBatchRow } from '@/api/contract'
import { useStockBatch } from '@/api/hooks/use-stock-batches'
import { useCan } from '@/hooks/use-can'
import { formatDateTime, formatIsoDate, formatMoney } from '@/lib/format-display'
import { ExpiryBadge } from '@/components/expiry-badge'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { Button } from '@/components/ui/button'
import type { BatchActionHandlers } from './stock-batch-row-actions'

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[7rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}

type Props = { row: StockBatchRow } & Pick<BatchActionHandlers, 'onStatus' | 'onRecall'>

/** Chi tiết lô mở ngay dưới dòng (khuôn chi tiết phiếu): thông tin, lý do khoá, sổ kho của lô, thao tác. */
export function StockBatchRowDetail({ row, onStatus, onRecall }: Props) {
  const canBlock = useCan('stock-batch:block')
  const { data } = useStockBatch(row.be?.batchId)
  // Chưa tải xong thì dùng dòng bảng (cùng nội dung).
  const r = data ?? row
  const be = r.be
  const status = be?.status ?? 'AVAILABLE'

  return (
    // Nền xám nhạt + vạch xanh bên trái: tách khối chi tiết khỏi các dòng lô xung quanh.
    <div className='bg-muted/40 border-s-[3px] border-sky-500 px-5 py-4'>
      {/* Bảng lô rộng hơn khung (cuộn ngang): nội dung dính mép trái + giới hạn bề rộng để nút không trôi khỏi màn. */}
      <div className='sticky left-5 max-w-5xl space-y-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Trạng thái'>
          {be ? (
            <BatchStatusBadge status={be.status} reason={be.blockedReason} blockedAt={be.blockedAt} blockedByName={be.blockedByName} />
          ) : (
            '—'
          )}
        </Info>
        <Info label='NSX'>{formatIsoDate(r.lot.mfgDate)}</Info>
        <Info label='HSD'>
          <span className='inline-flex items-center gap-2'>
            {formatIsoDate(r.lot.expDate)}
            <ExpiryBadge expDate={r.lot.expDate} />
          </span>
        </Info>
        <Info label='Tồn thực'>
          {r.qtyOnHand.toLocaleString('vi-VN')} {r.baseUnitName.toLowerCase()}
        </Info>
        <Info label='Đang giữ'>{(be?.reservedQty ?? 0).toLocaleString('vi-VN')}</Info>
        <Info label='Khả dụng'>{(be?.availableQty ?? 0).toLocaleString('vi-VN')}</Info>
        <Info label='Giá nhập/đv gốc'>{be ? formatMoney(be.importPrice) : '—'}</Info>
        <Info label='Nhà cung cấp'>{be?.supplierName ?? '—'}</Info>
        {be && status !== 'AVAILABLE' && (
          <Info label='Lý do khoá'>
            {be.blockedReason ?? '—'}
            <span className='text-muted-foreground block text-xs font-normal'>
              {be.blockedByName ?? '—'}
              {be.blockedAt ? ` · ${formatDateTime(be.blockedAt)}` : ''}
            </span>
          </Info>
        )}
      </div>

      {be && (
        <div className='bg-background max-h-72 overflow-auto rounded-md border'>
          <StockMovementsList batchId={be.batchId} hideProduct hideLot />
        </div>
      )}

      {canBlock && be && (
        <div className='flex flex-wrap items-center gap-2'>
          {status !== 'QUARANTINE' && (
            <Button size='sm' variant='outline' onClick={() => onStatus(r, 'QUARANTINE')}>Cách ly</Button>
          )}
          {status !== 'RECALLED' && (
            <Button size='sm' variant='outline' className='text-destructive' onClick={() => onStatus(r, 'RECALLED')}>Thu hồi</Button>
          )}
          {status !== 'AVAILABLE' && (
            <Button size='sm' variant='outline' onClick={() => onStatus(r, 'AVAILABLE')}>Mở khoá</Button>
          )}
          <Button size='sm' variant='outline' onClick={() => onRecall(r)}>Thu hồi theo số lô…</Button>
        </div>
      )}
      </div>
    </div>
  )
}
