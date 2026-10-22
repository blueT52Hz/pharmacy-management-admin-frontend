import type { PaymentMethod } from '@/api/contract'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BePayFields } from './be-pay-fields'

type Props = {
  /** Hình thức đã chọn ở giỏ — checkout chỉ thêm mã giao dịch khi chuyển khoản. */
  method: PaymentMethod
  transactionCode: string
  onTransactionCodeChange: (v: string) => void
  /** Giỏ có thuốc kê đơn → bắt buộc mã đơn + bác sĩ kê (BE chặn thu 1800 nếu thiếu). */
  needPrescription: boolean
  rxCode: string
  onRxCodeChange: (v: string) => void
  rxDoctor: string
  onRxDoctorChange: (v: string) => void
  disabled?: boolean
}

/** Trường nhập riêng checkout BE: mã giao dịch (chuyển khoản) + đơn thuốc (thuốc kê đơn). */
export function CheckoutBeFields({
  method, transactionCode, onTransactionCodeChange, needPrescription,
  rxCode, onRxCodeChange, rxDoctor, onRxDoctorChange, disabled,
}: Props) {
  return (
    <div className='space-y-3'>
      <BePayFields
        hideMethod
        method={method}
        onMethodChange={() => {}}
        transactionCode={transactionCode}
        onTransactionCodeChange={onTransactionCodeChange}
        disabled={disabled}
      />
      {needPrescription && (
        <div className='space-y-3 rounded-md border p-3'>
          <p className='text-sm font-medium'>Đơn thuốc</p>
          <div className='space-y-1.5'>
            <Label htmlFor='be-rx-code'>Mã đơn thuốc <span className='text-destructive'>*</span></Label>
            <Input
              id='be-rx-code'
              maxLength={50}
              disabled={disabled}
              value={rxCode}
              onChange={(e) => onRxCodeChange(e.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='be-rx-doctor'>Bác sĩ kê đơn <span className='text-destructive'>*</span></Label>
            <Input
              id='be-rx-doctor'
              maxLength={150}
              disabled={disabled}
              value={rxDoctor}
              onChange={(e) => onRxDoctorChange(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
