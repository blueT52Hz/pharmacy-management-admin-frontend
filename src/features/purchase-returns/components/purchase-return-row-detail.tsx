import type { ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Ban, Copy, ExternalLink, FileDown } from 'lucide-react'
import { SUPPLIER_PAYMENT_METHOD_LABELS } from '@/api/contract'
import { usePurchaseReturn } from '@/api/hooks/use-purchase-returns'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanSeeCost, useSession } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { PurchaseReturnDetailLines } from './purchase-return-detail-lines'
import { PurchaseReturnMetaEditor } from './purchase-return-meta-editor'
import { PurchaseReturnStatusBadge } from './purchase-return-status-badge'
import { money } from './purchase-returns-columns'
import { downloadPurchaseReturnDetailsCsv } from './purchase-returns-export'
import { canCancelPurchaseReturn, useCancelPurchaseReturnDialog } from './use-cancel-purchase-return'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[8rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}
function Sum({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className='flex justify-between gap-6 text-sm'>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={strong ? 'font-bold tabular-nums' : 'tabular-nums'}>{money(value)}</span>
    </div>
  )
}

/** Chi tiết phiếu trả hàng nhập mở ngay dưới dòng (KiotViet) + thao tác theo trạng thái. */
export function PurchaseReturnRowDetail({ id }: { id: string }) {
  const { data: d, isLoading } = usePurchaseReturn(id)
  const session = useSession()
  const canWrite = useCan('stock-adjustment:create')
  const canSeeDebt = useCan('supplier-debt:read')
  // Không có quyền xem giá nhập: BE trả tiền phiếu = null (K8) → bỏ khối tiền + nút xuất file.
  const seeCost = useCanSeeCost()
  // BE: sửa meta phiếu đã trả / DQG chưa có; thêm lý do trả + lý do huỷ.
  const real = isRealDomain('purchase-return')
  const navigate = useNavigate()
  const { request: requestCancel, dialog: cancelDialog } = useCancelPurchaseReturnDialog()
  if (isLoading || !d) return <Skeleton className='m-3 h-40' />

  return (
    <div className='bg-muted/40 space-y-3 border-s-[3px] border-sky-500 px-5 py-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Mã trả hàng nhập'>{d.code}</Info>
        <Info label='Thời gian'>{formatDocDateTime(d.returnedAt)}</Info>
        <Info label='Trạng thái'><span className='inline-flex flex-wrap items-center gap-1.5'><PurchaseReturnStatusBadge status={d.status} /><DqgLockedBadge doc={d} /></span></Info>
        <Info label='Nhà cung cấp'>{d.supplierName} <span className='text-muted-foreground'>({d.supplierCode})</span></Info>
        <Info label='Người trả'>{d.returnerName || '-'}</Info>
        <Info label='Người tạo'>{d.createdByName}</Info>
        <Info label='Chi nhánh'>{d.branchName}</Info>
        <Info label='Mã nhập hàng'>
          {d.goodsReceiptId ? (
            <Link to='/goods-receipts' search={{ expand: d.goodsReceiptId, code: d.goodsReceiptCode }} className='text-primary hover:underline'>
              {d.goodsReceiptCode}
            </Link>
          ) : '-'}
        </Info>
        {real && <Info label='Lý do trả hàng'>{d.reason || '-'}</Info>}
        {real && d.status === 'cancelled' && <Info label='Lý do huỷ'>{d.cancelReason || '-'}</Info>}
        {(real || d.status !== 'completed') && <Info label='Ghi chú'>{d.note || '-'}</Info>}
      </div>
      {!real && d.status === 'completed' && canWrite && <PurchaseReturnMetaEditor key={`${d.id}-${d.returnedAt}-${d.note}-${d.returnerId}`} doc={d} />}
      {!real && d.status === 'completed' && !canWrite && d.note && <Info label='Ghi chú'>{d.note}</Info>}
      <PurchaseReturnDetailLines doc={d} />
      <div className='ms-auto grid max-w-sm gap-1'>
        <Sum label='Số lượng mặt hàng' value={d.itemCount} />
        {!seeCost && <Sum label='Tổng số lượng' value={d.totalQty} />}
        {seeCost && (
          <>
            <Sum label={`Tổng tiền hàng (${money(d.totalQty)})`} value={d.goodsAmount} />
            <Sum label='Giảm giá' value={d.discount} />
            {d.refundExpense > 0 && <Sum label='Chi phí nhập hoàn lại' value={d.refundExpense} />}
            <Sum label='NCC cần trả' value={d.totalAmount} strong />
            {canSeeDebt && <Sum label={`NCC đã trả (${SUPPLIER_PAYMENT_METHOD_LABELS[d.payMethod]})`} value={d.supplierPaid} />}
          </>
        )}
      </div>
      {!real && d.status === 'completed' && <DqgStatusBlock docType='stock_out' docId={d.id} />}

      <div className='flex flex-wrap items-center justify-end gap-2'>
        {canCancelPurchaseReturn(session, d) && (
          <Button variant='outline' size='sm' className='text-destructive' onClick={() => requestCancel(d)}>
            <Ban className='size-4' /> Huỷ
          </Button>
        )}
        {d.status !== 'draft' && canWrite && (
          <Button variant='outline' size='sm' onClick={() => navigate({ to: '/purchase-returns/new', search: { copyFrom: d.id } })}>
            <Copy className='size-4' /> Sao chép
          </Button>
        )}
        {seeCost && (
          <Button variant='outline' size='sm' onClick={() => downloadPurchaseReturnDetailsCsv([d])}>
            <FileDown className='size-4' /> Xuất file
          </Button>
        )}
        {d.status === 'draft' && (
          <Button size='sm' onClick={() => navigate({ to: '/purchase-returns/$id', params: { id: d.id } })}>
            <ExternalLink className='size-4' /> Mở phiếu
          </Button>
        )}
      </div>
      {cancelDialog}
    </div>
  )
}
