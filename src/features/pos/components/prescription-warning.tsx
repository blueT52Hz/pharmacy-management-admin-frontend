import { ShieldAlert, FileText } from 'lucide-react'
import type { Customer, Drug } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { BeMissingNote } from '@/components/be-missing'
import { Alert,AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { CustomerCombobox } from './customer-combobox'

type Props = {
  rxDrugs: Drug[]
  controlledDrugs: Drug[]
  customer?: Customer
  rxConfirmed: boolean
  onRxConfirmedChange: (v: boolean) => void
  controlledConfirmed: boolean
  onControlledConfirmedChange: (v: boolean) => void
  disabled?: boolean
  /** Chế độ BE (`sales-order` thật): bỏ checkbox xác nhận + khối kiểm soát (R13). */
  beMode?: boolean
}

/**
 * Cảnh báo thuốc kê đơn / kiểm soát trong dialog hoàn tất. Không tích xác nhận
 * thì dialog không cho bán (checkout-dialog đọc cùng các cờ này).
 */
export function PrescriptionWarning({
  rxDrugs,
  controlledDrugs,
  customer,
  rxConfirmed,
  onRxConfirmedChange,
  controlledConfirmed,
  onControlledConfirmedChange,
  disabled,
  beMode,
}: Props) {
  const setCustomerId = useCartStore((s) => s.setCustomerId)
  const customerId = useCartStore((s) => s.customerId)

  // Thuốc kiểm soát thường cũng kê đơn; chỉ hỏi Rx riêng cho phần còn lại
  // để người bán không phải tích hai lần cho cùng một thuốc.
  const rxOnly = rxDrugs.filter((d) => !d.isControlled)

  // Chế độ BE: không có cờ kiểm soát/sổ theo dõi; mọi thuốc kê đơn nhập mã đơn + bác sĩ ở form checkout
  // (thay checkbox xác nhận). Khối kiểm soát chỉ báo "BE chưa có".
  if (beMode) {
    return (
      <div className='space-y-3'>
        {rxDrugs.length > 0 && (
          <Alert>
            <FileText />
            <AlertTitle>Thuốc kê đơn</AlertTitle>
            <AlertDescription>
              <ul className='list-inside list-disc'>
                {rxDrugs.map((d) => (
                  <li key={d.id}>{d.name}</li>
                ))}
              </ul>
              <p>Nhập mã đơn thuốc và bác sĩ kê đơn bên dưới (bắt buộc).</p>
            </AlertDescription>
          </Alert>
        )}
        {controlledDrugs.length > 0 && (
          <div className='space-y-1 rounded-md border border-dashed p-3 text-sm'>
            <p className='flex items-center gap-2'>
              <ShieldAlert className='size-4' /> Thuốc kiểm soát đặc biệt / sổ theo dõi
            </p>
            <BeMissingNote />
            <p className='text-muted-foreground text-xs'>BE chưa có cờ thuốc kiểm soát.</p>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className='space-y-3'>
      {rxOnly.length > 0 && (
        <Alert>
          <FileText />
          <AlertTitle>Thuốc kê đơn</AlertTitle>
          <AlertDescription className='space-y-2'>
            <ul className='list-inside list-disc'>
              {rxOnly.map((d) => (
                <li key={d.id}>{d.name}</li>
              ))}
            </ul>
            <div className='flex items-center gap-2'>
              <Checkbox
                id='confirm-rx'
                checked={rxConfirmed}
                disabled={disabled}
                onCheckedChange={(v) => onRxConfirmedChange(v === true)}
              />
              <Label htmlFor='confirm-rx' className='text-foreground'>
                Tôi xác nhận khách có đơn thuốc hợp lệ
              </Label>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {controlledDrugs.length > 0 && (
        <Alert variant='destructive' className='border-destructive/50'>
          <ShieldAlert />
          <AlertTitle>Thuốc kiểm soát đặc biệt</AlertTitle>
          <AlertDescription className='space-y-3'>
            <ul className='list-inside list-disc'>
              {controlledDrugs.map((d) => (
                <li key={d.id}>{d.name}</li>
              ))}
            </ul>
            <p>
              Bắt buộc có thông tin khách hàng (tên và số điện thoại) để ghi sổ
              theo dõi.
            </p>
            {/* Chưa chọn khách thì cho chọn ngay trong dialog, khỏi đóng ra. */}
            {(!customer || !customer.phone) && (
              <div className='space-y-1.5'>
                <CustomerCombobox
                  value={customerId}
                  onChange={setCustomerId}
                  disabled={disabled}
                />
                {customer && !customer.phone && (
                  <p>Khách này chưa có số điện thoại — chọn khách khác hoặc bổ sung ở mục Khách hàng.</p>
                )}
              </div>
            )}
            <div className='flex items-center gap-2'>
              <Checkbox
                id='confirm-controlled'
                checked={controlledConfirmed}
                disabled={disabled}
                onCheckedChange={(v) => onControlledConfirmedChange(v === true)}
              />
              <Label htmlFor='confirm-controlled' className='text-destructive'>
                Tôi xác nhận khách có đơn thuốc hợp lệ và đã ghi nhận thông tin khách
              </Label>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
