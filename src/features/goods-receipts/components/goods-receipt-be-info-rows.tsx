import type { ReactNode } from 'react'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { formatVnDate } from '@/lib/vn-time'
import { PAYMENT_STATUS_LABELS } from './goods-receipts-columns'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[8rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}

/** Các dòng thông tin chỉ có ở chế độ BE: VAT, HĐ NCC, ngày nhận, thanh toán, người xác nhận, thông tin huỷ. */
export function GoodsReceiptBeInfoRows({ d }: { d: GoodsReceiptWithLines }) {
  // Chỉ suy ra khi hiển thị (không đổi paymentStatus đã lưu): đã trả đủ phần nợ còn lại sau khi trừ trả hàng NCC.
  const settledNet = d.returnedAmount > 0 && d.paidAmount >= d.totalAmount - d.returnedAmount
  return (
    <>
      <Info label='Ngày HĐ NCC'>{d.supplierInvoiceDate ? formatVnDate(d.supplierInvoiceDate) : '-'}</Info>
      <Info label='Ngày nhận hàng'>{d.receivedAt ? formatDocDateTime(d.receivedAt) : '-'}</Info>
      <Info label='VAT'>{money(d.vatAmount ?? 0)}</Info>
      {d.status === 'confirmed' && d.paymentStatus && <Info label='Thanh toán'>{settledNet ? 'Đã thanh toán (đã trừ trả hàng)' : PAYMENT_STATUS_LABELS[d.paymentStatus]}</Info>}
      {d.confirmedByName && <Info label='Người xác nhận'>{d.confirmedByName}</Info>}
      {d.status === 'cancelled' && (
        <>
          <Info label='Lý do huỷ'>{d.cancelReason || '-'}</Info>
          <Info label='Người huỷ'>{d.cancelledByName || '-'}</Info>
          <Info label='Huỷ lúc'>{d.cancelledAt ? formatDocDateTime(d.cancelledAt) : '-'}</Info>
        </>
      )}
    </>
  )
}
