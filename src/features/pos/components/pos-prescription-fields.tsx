import type { ReactNode } from 'react'
import type { SalePrescription } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { Checkbox } from '@/components/ui/checkbox'
import { DateInput, isoToDisplay } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const EMPTY: SalePrescription = { doctorName: '' }

/**
 * Ô hẹp (lưới 2 cột ở giỏ POS) cắt mất chữ → rê chuột vào ô hiện đủ tên ô, kèm nội dung đã gõ (xem hết không phải
 * kéo con trỏ trong ô). Bấm vào gõ thì Radix tự ẩn. Bọc bằng div để dùng được cả với DateInput (không nhận ref).
 */
function Hint({ label, caption, value, className, children }: {
  label: string
  /** Nhãn hiện sẵn phía trên ô (placeholder mất khi đã gõ). */
  caption: string
  value?: string
  className?: string
  children: ReactNode
}) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <div className={className}>
          <span className='text-muted-foreground mb-0.5 block text-xs'>{caption}</span>
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent side='top' className='max-w-xs'>
        <p className={value?.trim() ? 'font-semibold' : undefined}>{label}</p>
        {value?.trim() && <p className='break-words whitespace-pre-wrap'>{value}</p>}
      </TooltipContent>
    </Tooltip>
  )
}

/** Ô tích "Bán thuốc theo đơn" của KiotViet nhà thuốc + thông tin đơn ghi vào hoá đơn. */
export function PosPrescriptionFields({ disabled }: { disabled?: boolean }) {
  const prescription = useCartStore((s) => s.prescription)
  const setPrescription = useCartStore((s) => s.setPrescription)
  const patch = (p: Partial<SalePrescription>) =>
    setPrescription({ ...(prescription ?? EMPTY), ...p })
  // Ô trống gửi undefined, không gửi chuỗi rỗng lên server.
  const text = (v: string) => (v.trim() ? v : undefined)

  return (
    <div className='min-w-0 flex-1 space-y-2'>
      <div className='flex items-center gap-2'>
        <Checkbox
          id='pos-rx-sale'
          checked={!!prescription}
          disabled={disabled}
          onCheckedChange={(v) => setPrescription(v ? EMPTY : undefined)}
        />
        <Label htmlFor='pos-rx-sale' className='font-normal'>Bán thuốc theo đơn</Label>
      </div>
      {prescription && (
        <div className='grid grid-cols-2 gap-2 rounded-md border p-2'>
          <Hint label='Mã đơn thuốc' caption='Mã đơn thuốc' value={prescription.code}>
            <Input
              className='h-8'
              placeholder='Mã đơn thuốc'
              value={prescription.code ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ code: text(e.target.value) })}
            />
          </Hint>
          <Hint label='Ngày kê đơn (dd/mm/yyyy)' caption='Ngày kê đơn' value={isoToDisplay(prescription.prescribedAt ?? '')}>
            <DateInput
              size='sm'
              aria-label='Ngày kê đơn'
              value={prescription.prescribedAt ?? ''}
              disabled={disabled}
              onChange={(v) => patch({ prescribedAt: text(v) })}
            />
          </Hint>
          <Hint label='Bác sĩ kê đơn (bắt buộc)' caption='Bác sĩ kê đơn *' value={prescription.doctorName}>
            <Input
              className='h-8'
              placeholder='Bác sĩ kê đơn *'
              value={prescription.doctorName}
              disabled={disabled}
              onChange={(e) => patch({ doctorName: e.target.value })}
            />
          </Hint>
          <Hint label='Cơ sở khám bệnh' caption='Cơ sở khám bệnh' value={prescription.facility}>
            <Input
              className='h-8'
              placeholder='Cơ sở khám bệnh'
              value={prescription.facility ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ facility: text(e.target.value) })}
            />
          </Hint>
          <Hint label='Chẩn đoán' caption='Chẩn đoán' value={prescription.diagnosis} className='col-span-2'>
            <Input
              className='h-8'
              placeholder='Chẩn đoán'
              value={prescription.diagnosis ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ diagnosis: text(e.target.value) })}
            />
          </Hint>
        </div>
      )}
    </div>
  )
}
