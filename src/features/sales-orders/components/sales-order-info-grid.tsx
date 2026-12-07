import type { ReactNode } from 'react'
import { PAYMENT_METHOD_LABELS, type SalesOrderDetail } from '@/api/contract'
import { BeMissing } from '@/components/be-missing'
import { isoToDisplay } from '@/components/date-input'
import { formatDateTime } from './sales-orders-columns'

type Props = {
  order: SalesOrderDetail
  be: boolean
  bookMissing: boolean
  customerLabel: string
  customerPhone?: string
}

/** Khối thông tin chung dạng lưới 3 cột (2/1 cột trên màn hẹp): nhãn mờ + giá trị. */
export function SalesOrderInfoGrid({
  order,
  be,
  bookMissing,
  customerLabel,
  customerPhone,
}: Props) {
  const items: [string, ReactNode][] = [
    ['Thời điểm bán', formatDateTime(order.soldAt)],
    ['Người lập', be ? order.staffName : undefined],
    ['Khách hàng', customerPhone ? `${customerLabel} (${customerPhone})` : customerLabel],
    [
      'Thanh toán',
      be && order.status === 'draft' ? 'Chưa thu' : PAYMENT_METHOD_LABELS[order.paymentMethod],
    ],
    [
      'Bảng giá',
      bookMissing ? (
        <BeMissing>Bảng giá chung</BeMissing>
      ) : (
        (order.priceBookName ?? 'Bảng giá chung')
      ),
    ],
  ].filter(([, v]) => v) as [string, ReactNode][]
  // Các trường dưới chỉ hiện ở đơn BE (như bản gốc); trống thì bỏ qua.
  const optional: [string, string | undefined][] = [
    ['Mã giao dịch', order.transactionCode],
    ['Mã đơn thuốc', order.prescriptionCode],
    ['Ngày kê đơn', isoToDisplay(order.prescribedAt ?? '')],
    ['Bác sĩ kê đơn', order.prescriberName],
    ['Cơ sở khám bệnh', order.prescriptionFacility],
    ['Chẩn đoán', order.prescriptionDiagnosis],
  ]
  if (be) for (const [k, v] of optional) if (v) items.push([k, v])

  return (
    <dl className='bg-muted/30 grid gap-x-6 gap-y-2.5 rounded-md border px-4 py-3 text-sm sm:grid-cols-2 lg:grid-cols-3'>
      {items.map(([k, v]) => (
        <div key={k} className='min-w-0'>
          <dt className='text-muted-foreground text-xs'>{k}</dt>
          <dd className='font-medium break-words'>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
