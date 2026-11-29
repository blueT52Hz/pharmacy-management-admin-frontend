import { useState } from 'react'
import { isDqgLocked } from '@/api/contract'
import { useNavigate } from '@tanstack/react-router'
import { Ban, Copy, ExternalLink, FileDown, Undo2, Wallet } from 'lucide-react'
import { useGoodsReceipt } from '@/api/hooks/use-goods-receipts'
import { useReturnableReceipt } from '@/api/hooks/use-purchase-returns'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanSeeCost } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { GoodsReceiptBeInfoRows, Info } from './goods-receipt-be-info-rows'
import { GoodsReceiptCancelDialog } from './goods-receipt-cancel-dialog'
import { GoodsReceiptDetailLines } from './goods-receipt-detail-lines'
import { GoodsReceiptMetaEditor } from './goods-receipt-meta-editor'
import { GoodsReceiptPaymentDialog } from './goods-receipt-payment-dialog'
import { GoodsReceiptPaymentsTab } from './goods-receipt-payments-tab'
import { GoodsReceiptStatusBadge } from './goods-receipt-status-badge'
import { downloadGoodsReceiptDetailsCsv } from './goods-receipts-export'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

function Sum({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className='flex justify-between gap-6 text-sm'>
      <span className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</span>
      <span className={strong ? 'font-bold tabular-nums' : 'tabular-nums'}>{money(value)}</span>
    </div>
  )
}

/** Chi tiết phiếu nhập mở ngay dưới dòng (KiotViet): tab Thông tin / Lịch sử thanh toán + thao tác theo trạng thái. */
export function GoodsReceiptRowDetail({ id }: { id: string }) {
  const { data: d, isLoading } = useGoodsReceipt(id)
  const canWrite = useCan('goods-receipt:create')
  const canCancel = useCan('goods-receipt:cancel')
  const canSeeDebt = useCan('supplier-debt:read')
  // Không có quyền xem giá nhập: BE trả tiền phiếu = null (K8) → bỏ khối tổng tiền.
  const seeCost = useCanSeeCost()
  // Phiếu đã nhập: cập nhật thanh toán = lập phiếu chi nên BE đòi thêm supplier-debt:write.
  const canConfirm = useCan('goods-receipt:confirm')
  const canWriteDebt = useCan('supplier-debt:write')
  const canPay = canConfirm && canWriteDebt
  const canReturn = useCan('stock-adjustment:create')
  const real = isRealDomain('goods-receipt')
  // Chỉ hỏi "còn trả được" khi phiếu đã nhập và có quyền; ẩn nút nếu đã trả hết / hết tồn. Chế độ BE: trả hàng nhập để đợt 6.
  const { data: returnable } = useReturnableReceipt(d?.status === 'confirmed' && canReturn ? id : undefined)
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const [paying, setPaying] = useState(false)
  if (isLoading || !d) return <Skeleton className='m-3 h-40' />
  // Phiếu đã nhập + có quyền: form sửa bên dưới đã có ô Người nhập → không lặp nhãn ở lưới thông tin.
  const metaEditable = d.status === 'confirmed' && canWrite

  const info = (
    <div className='space-y-4'>
      <div className='grid gap-x-8 gap-y-2 md:grid-cols-3'>
        <Info label='Mã nhập hàng'>{d.code}</Info>
        <Info label='Thời gian'>{formatDocDateTime(d.receiptDate)}</Info>
        <Info label='Trạng thái'><span className='inline-flex flex-wrap items-center gap-1.5'><GoodsReceiptStatusBadge status={d.status} /><DqgLockedBadge doc={d} /></span></Info>
        <Info label='Nhà cung cấp'>{d.supplierName} <span className='text-muted-foreground'>({d.supplierCode})</span></Info>
        {!metaEditable && <Info label='Người nhập'>{d.receiverName || '—'}</Info>}
        <Info label='Người tạo'>{d.createdByName || '—'}</Info>
        <Info label='Chi nhánh'>{d.branchName}</Info>
        <Info label='Số HĐ đầu vào'>{d.invoiceNo || '—'}</Info>
        {real && <GoodsReceiptBeInfoRows d={d} />}
        {d.status !== 'confirmed' && <Info label='Ghi chú'>{d.note || '—'}</Info>}
      </div>
      {metaEditable && <GoodsReceiptMetaEditor key={`${d.id}-${d.receiptDate}-${d.note}-${d.receiverId}`} doc={d} />}
      {d.status === 'confirmed' && !canWrite && d.note && <Info label='Ghi chú'>{d.note}</Info>}
      <GoodsReceiptDetailLines doc={d} />
      <div className='ms-auto grid max-w-sm gap-1'>
        <Sum label='Số lượng mặt hàng' value={d.itemCount} />
        {!seeCost && <Sum label='Tổng số lượng' value={d.totalQty} />}
        {seeCost && (
        <>
        <Sum label={`Tổng tiền hàng (${money(d.totalQty)})`} value={d.goodsAmount} />
        <Sum label='Giảm giá' value={d.discount} />
        {real && <Sum label='VAT' value={d.vatAmount ?? 0} />}
        {d.expenses.length > 0 && <Sum label='Chi phí nhập trả NCC' value={d.supplierExpense} />}
        <Sum label='Cần trả NCC' value={d.totalAmount} strong />
        {d.expenses.length > 0 && <Sum label='Chi phí nhập khác' value={d.otherExpense} />}
        {canSeeDebt && d.status === 'confirmed' && <Sum label='Tiền đã trả NCC' value={d.paidAmount} />}
        </>
        )}
      </div>
      {d.status === 'confirmed' && <DqgStatusBlock docType='stock_in' docId={d.id} />}
    </div>
  )

  return (
    <div className='bg-muted/40 space-y-3 border-s-[3px] border-sky-500 px-5 py-4'>
      {canSeeDebt && d.status === 'confirmed' ? (
        <Tabs defaultValue='info'>
          <TabsList><TabsTrigger value='info'>Thông tin</TabsTrigger><TabsTrigger value='payments'>Lịch sử thanh toán</TabsTrigger></TabsList>
          <TabsContent value='info' className='pt-2'>{info}</TabsContent>
          <TabsContent value='payments' className='pt-2'><GoodsReceiptPaymentsTab id={d.id} /></TabsContent>
        </Tabs>
      ) : info}

      <div className='flex flex-wrap items-center justify-end gap-2'>
        {/* BE huỷ được cả phiếu đã nhập (tồn bị đảo); mock chỉ huỷ nháp. */}
        {(d.status === 'draft' || (real && d.status === 'confirmed')) && canCancel && !isDqgLocked(d) && (
          <Button variant='outline' size='sm' className='text-destructive' onClick={() => setAsking(true)}>
            <Ban className='size-4' /> Huỷ
          </Button>
        )}
        {d.status !== 'draft' && canWrite && (
          <Button variant='outline' size='sm' onClick={() => navigate({ to: '/goods-receipts/new', search: { copyFrom: d.id } })}>
            <Copy className='size-4' /> Sao chép
          </Button>
        )}
        {seeCost && (
          <Button variant='outline' size='sm' onClick={() => downloadGoodsReceiptDetailsCsv([d])}>
            <FileDown className='size-4' /> Xuất file
          </Button>
        )}
        {real && d.status === 'confirmed' && canPay && canSeeDebt && seeCost && (
          <Button variant='outline' size='sm' onClick={() => setPaying(true)}>
            <Wallet className='size-4' /> Cập nhật thanh toán
          </Button>
        )}
        {d.status === 'confirmed' && canReturn && returnable?.lines.some((l) => l.maxReturnable > 0) && (
          <Button variant='outline' size='sm' onClick={() => navigate({ to: '/purchase-returns/new', search: { receiptId: d.id } })}>
            <Undo2 className='size-4' /> Trả hàng nhập
          </Button>
        )}
        <Button size='sm' onClick={() => navigate({ to: '/goods-receipts/$id', params: { id: d.id } })}>
          <ExternalLink className='size-4' /> Mở phiếu
        </Button>
      </div>
      <GoodsReceiptCancelDialog open={asking} onOpenChange={setAsking} receipt={{ id: d.id, code: d.code, status: d.status }} />
      {real && paying && (
        <GoodsReceiptPaymentDialog open onOpenChange={setPaying}
          receipt={{ id: d.id, code: d.code, totalAmount: d.totalAmount, paidAmount: d.paidAmount, returnedAmount: d.returnedAmount }} />
      )}
    </div>
  )
}
