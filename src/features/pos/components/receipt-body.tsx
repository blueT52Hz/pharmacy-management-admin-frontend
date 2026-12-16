import { lineBookLabel } from '@/lib/order-line-book'
import { QRCodeSVG } from 'qrcode.react'
import {
  PAYMENT_METHOD_LABELS,
  type SalesOrderDetail,
} from '@/api/contract'
import { formatMoney } from '@/lib/format-display'
import { formatVnDateTime } from '@/lib/vn-time'

export type ReceiptBodyProps = {
  order: SalesOrderDetail
  branchName?: string
  branchAddress?: string
  customerName?: string
  sellerName?: string
  drugName: (drugId: string) => string
  unitName: (unitId: string) => string
  /** PHA-101: có thì in QR "hướng dẫn dùng thuốc" ở cuối hoá đơn. */
  guidanceUrl?: string
  /** Chỉ dùng cho bản xem trước: giữ chỗ QR khi mã chưa được tạo (mã tạo lúc bấm In). */
  qrPlaceholder?: boolean
}

const formatDateTime = (iso: string) => formatVnDateTime(iso, { seconds: true })

/**
 * Nội dung hoá đơn khổ hẹp (giấy in nhiệt 80mm). Dùng chữ đơn sắc, không phụ
 * thuộc theme: bản in phải đọc được dù app đang ở chế độ tối.
 */
export function ReceiptBody({
  order,
  branchName,
  branchAddress,
  customerName,
  sellerName,
  drugName,
  unitName,
  guidanceUrl,
  qrPlaceholder,
}: ReceiptBodyProps) {
  return (
    <div
      className='mx-auto w-[80mm] bg-white p-3 font-mono text-[12px] leading-snug text-black'
      data-testid='receipt'
    >
      <div className='text-center'>
        <div className='text-sm font-bold uppercase'>Nhà thuốc</div>
        {branchName && <div>{branchName}</div>}
        {branchAddress && <div>{branchAddress}</div>}
        <div className='mt-2 font-bold'>HOÁ ĐƠN BÁN HÀNG</div>
      </div>

      <div className='mt-2 space-y-0.5 border-t border-dashed border-black pt-2'>
        <div>Số: {order.code}</div>
        <div>Ngày: {formatDateTime(order.soldAt)}</div>
        {(order.staffName ?? sellerName) && <div>Người bán: {order.staffName ?? sellerName}</div>}
        <div>Khách: {order.customerName ?? customerName ?? 'Khách lẻ'}</div>
        {order.prescription ? (
          <div>
            Đơn thuốc{order.prescription.code ? ` ${order.prescription.code}` : ''} · BS {order.prescription.doctorName}
            {order.prescription.facility ? ` · ${order.prescription.facility}` : ''}
          </div>
        ) : (
          // Đơn BE: không in chẩn đoán (dữ liệu sức khoẻ).
          (order.prescriptionCode || order.prescriberName || order.prescriptionFacility) && (
            <div>
              Đơn thuốc{order.prescriptionCode ? ` ${order.prescriptionCode}` : ''}
              {order.prescriberName ? ` · BS ${order.prescriberName}` : ''}
              {order.prescriptionFacility ? ` · ${order.prescriptionFacility}` : ''}
            </div>
          )
        )}
        {order.status === 'voided' && (
          <div className='font-bold'>*** HOÁ ĐƠN ĐÃ HUỶ ***</div>
        )}
      </div>

      <div className='mt-2 space-y-1.5 border-t border-dashed border-black pt-2'>
        {order.lines.map((l) => (
          <div key={l.id}>
            <div className='font-bold'>{l.drugName ?? drugName(l.drugId)}</div>
            <div className='flex justify-between'>
              <span>
                {l.qty} {(l.unitName ?? unitName(l.unitId)).toLowerCase()} x {formatMoney(l.unitPrice)}
                {l.listPrice !== undefined && l.listPrice > l.unitPrice && (
                  <> (giảm {formatMoney(l.listPrice - l.unitPrice)})</>
                )}
              </span>
              <span>{formatMoney(l.lineAmount)}</span>
            </div>
            {lineBookLabel(order, l) && <div>{lineBookLabel(order, l)}</div>}
            {l.note && <div className='italic'>{l.note}</div>}
          </div>
        ))}
      </div>

      <div className='mt-2 space-y-0.5 border-t border-dashed border-black pt-2'>
        <div className='flex justify-between'>
          <span>Tạm tính</span>
          <span>{formatMoney(order.subtotal)}</span>
        </div>
        <div className='flex justify-between'>
          <span>Giảm giá</span>
          <span>- {formatMoney(order.discount)}</span>
        </div>
        <div className='flex justify-between text-sm font-bold'>
          <span>TỔNG CỘNG</span>
          <span>{formatMoney(order.total)}</span>
        </div>
        <div>
          Thanh toán:{' '}
          {order.payments
            ? order.payments.map((p) => `${PAYMENT_METHOD_LABELS[p.method]} ${formatMoney(p.amount)}`).join(' + ')
            : PAYMENT_METHOD_LABELS[order.paymentMethod]}
        </div>
        {order.paidAmount !== undefined && order.paidAmount < order.total && (
          <>
            <div className='flex justify-between'>
              <span>Khách đã trả</span>
              <span>{formatMoney(order.paidAmount)}</span>
            </div>
            <div className='flex justify-between font-bold'>
              <span>Còn nợ</span>
              <span>{formatMoney(order.total - order.paidAmount)}</span>
            </div>
          </>
        )}
      </div>

      {guidanceUrl && (
        <div className='mt-3 flex flex-col items-center border-t border-dashed border-black pt-2'>
          {/* Nền trắng và viền yên tĩnh (marginSize) để máy in nhiệt quét được. */}
          <QRCodeSVG value={guidanceUrl} size={110} level='M' marginSize={2} bgColor='#ffffff' fgColor='#000000' />
          <div className='mt-1 text-center'>Quét mã để xem hướng dẫn dùng thuốc</div>
        </div>
      )}

      {!guidanceUrl && qrPlaceholder && (
        <div className='mt-3 flex flex-col items-center border-t border-dashed border-black pt-2'>
          <div className='flex size-[110px] items-center justify-center border border-dashed border-neutral-400 p-2 text-center text-neutral-500'>
            Mã QR tạo khi bấm In
          </div>
          <div className='mt-1 text-center'>Quét mã để xem hướng dẫn dùng thuốc</div>
        </div>
      )}

      <div className='mt-3 text-center'>Cảm ơn quý khách!</div>
    </div>
  )
}
