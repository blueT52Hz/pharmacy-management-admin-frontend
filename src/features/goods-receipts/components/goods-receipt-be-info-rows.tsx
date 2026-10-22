import type { ReactNode } from 'react'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { illustrativePick } from '@/lib/illustrative-values'
import { BeMissing } from '@/components/be-missing'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { PAYMENT_STATUS_LABELS } from './goods-receipts-columns'

const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const FAKE_STAFF = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu', 'Phạm Quốc Dũng'] as const

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid grid-cols-[8rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='min-w-0 font-medium'>{children}</span>
    </div>
  )
}

/** Người nhập: BE không có (R20) → minh hoạ đỏ gạch ngang. */
export const MissingReceiver = ({ id }: { id: string }) => <BeMissing>{illustrativePick(`gr:${id}:receiverName`, FAKE_STAFF)}</BeMissing>

/** Các dòng thông tin chỉ có ở chế độ BE: VAT, HĐ NCC, ngày nhận, thanh toán, người xác nhận, thông tin huỷ. */
export function GoodsReceiptBeInfoRows({ d }: { d: GoodsReceiptWithLines }) {
  return (
    <>
      <Info label='Ngày HĐ NCC'>{d.supplierInvoiceDate ? formatDocDateTime(d.supplierInvoiceDate).slice(0, 10) : '—'}</Info>
      <Info label='Ngày nhận hàng'>{d.receivedAt ? formatDocDateTime(d.receivedAt) : '—'}</Info>
      <Info label='VAT'>{money(d.vatAmount ?? 0)}</Info>
      {d.status === 'confirmed' && d.paymentStatus && <Info label='Thanh toán'>{PAYMENT_STATUS_LABELS[d.paymentStatus]}</Info>}
      {d.confirmedByName && <Info label='Người xác nhận'>{d.confirmedByName}</Info>}
      {d.status === 'cancelled' && (
        <>
          <Info label='Lý do hủy'>{d.cancelReason || '—'}</Info>
          <Info label='Người hủy'>{d.cancelledByName || '—'}</Info>
          <Info label='Hủy lúc'>{d.cancelledAt ? formatDocDateTime(d.cancelledAt) : '—'}</Info>
        </>
      )}
    </>
  )
}
