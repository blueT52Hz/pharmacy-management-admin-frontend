import { ShieldAlert, ClipboardCheck } from 'lucide-react'
import { DOSAGE_FORM_LABELS, type Customer, type Drug } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import type { PosSale } from '../lib/use-pos-sale'
import { CustomerCombobox } from './customer-combobox'

type Props = Pick<PosSale, 'lines' | 'units'> & {
  rxDrugs: Drug[]
  controlledDrugs: Drug[]
  customer?: Customer
  rxConfirmed: boolean
  onRxConfirmedChange: (v: boolean) => void
  controlledConfirmed: boolean
  onControlledConfirmedChange: (v: boolean) => void
  disabled?: boolean
  /** Chế độ BE (`sales-order` thật): bỏ checkbox xác nhận (BE kiểm đơn thuốc + SĐT khách ở server). */
  beMode?: boolean
}

/**
 * Cảnh báo thuốc kê đơn / kiểm soát trong dialog hoàn tất. Không tích xác nhận
 * thì dialog không cho bán (checkout-dialog đọc cùng các cờ này).
 */
export function PrescriptionWarning({
  lines,
  units,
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
  const drugList = (drugs: Drug[]) => (
    <ul className='w-full divide-y text-foreground'>
      {drugs.map((drug) => (
        <li
          key={drug.id}
          className='flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0'
        >
          <span className='min-w-0 text-lg leading-6 font-bold [overflow-wrap:anywhere] sm:text-xl'>
            {drug.name}
            <span className='mt-1 block text-[14px] leading-5 font-normal text-slate-600 dark:text-muted-foreground'>
              {[
                drug.strength,
                drug.dosageForm && DOSAGE_FORM_LABELS[drug.dosageForm],
                drug.code,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </span>
          <span className='max-w-[45%] shrink-0 text-end text-lg leading-6 font-bold [overflow-wrap:anywhere] tabular-nums sm:text-xl'>
            {lines
              .filter((line) => line.drugId === drug.id)
              .map((line, i) => (
                <span className='block' key={i}>
                  {line.qty}{' '}
                  {units.find((unit) => unit.id === line.unitId)?.name}
                </span>
              ))}
          </span>
        </li>
      ))}
    </ul>
  )

  // Khối thuốc kiểm soát: bắt buộc khách có SĐT. Mock thêm checkbox xác nhận; BE chặn đơn không SĐT ở server.
  const controlledBlock = controlledDrugs.length > 0 && (
    <Alert
      variant='destructive'
      className='border-destructive/40 bg-destructive/5'
    >
      <ShieldAlert />
      <AlertTitle>Thuốc kiểm soát đặc biệt</AlertTitle>
      <AlertDescription className='space-y-3'>
        {drugList(controlledDrugs)}
        <p>
          Bắt buộc có thông tin khách hàng (tên và số điện thoại) để ghi sổ theo
          dõi.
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
              <p>
                Khách này chưa có số điện thoại - chọn khách khác hoặc bổ sung ở
                mục Khách hàng.
              </p>
            )}
          </div>
        )}
        {!beMode && (
          <div className='flex items-center gap-2'>
            <Checkbox
              id='confirm-controlled'
              checked={controlledConfirmed}
              disabled={disabled}
              onCheckedChange={(v) => onControlledConfirmedChange(v === true)}
            />
            <Label htmlFor='confirm-controlled' className='text-destructive'>
              Tôi xác nhận khách có đơn thuốc hợp lệ và đã ghi nhận thông tin
              khách
            </Label>
          </div>
        )}
      </AlertDescription>
    </Alert>
  )

  return (
    <div className='space-y-3'>
      {controlledBlock}
      {rxOnly.length > 0 && (
        <section aria-label='Thuốc kê đơn'>
          <p className='mb-4 flex items-start gap-2.5 rounded-lg bg-amber-50 px-3 py-2.5 text-base font-medium text-balance text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'>
            <ClipboardCheck className='mt-0.5 size-5 shrink-0' aria-hidden />
            Đối chiếu tên thuốc và số lượng với đơn.
          </p>
          <div className='flex items-center justify-between gap-2 border-b pb-2.5 text-base font-medium text-slate-600 dark:text-muted-foreground'>
            <h3>Thuốc kê đơn ({rxOnly.length})</h3>
            <span>Số lượng</span>
          </div>
          <div className='pt-3'>
            {drugList(rxOnly)}
            {!beMode && (
              <div className='mt-3 flex items-center gap-2 border-t pt-3'>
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
            )}
          </div>
        </section>
      )}
    </div>
  )
}
