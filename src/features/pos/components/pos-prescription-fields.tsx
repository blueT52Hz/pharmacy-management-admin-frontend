import type { ReactNode } from 'react'
import type { SalePrescription } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { Checkbox } from '@/components/ui/checkbox'
import { DateInput, isoToDisplay } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldHint } from '@/components/field-hint'

const EMPTY: SalePrescription = { doctorName: '' }

/** Ô tích "Bán thuốc theo đơn" của KiotViet nhà thuốc + thông tin đơn ghi vào hoá đơn. */
export function PosPrescriptionFields({ disabled, action }: {
  disabled?: boolean
  /** Nút đặt bên phải hàng ô tích (vd "Thông tin bệnh nhân"). */
  action?: ReactNode
}) {
  const prescription = useCartStore((s) => s.prescription)
  const setPrescription = useCartStore((s) => s.setPrescription)
  const patch = (p: Partial<SalePrescription>) =>
    setPrescription({ ...(prescription ?? EMPTY), ...p })
  // Ô trống gửi undefined, không gửi chuỗi rỗng lên server.
  const text = (v: string) => (v.trim() ? v : undefined)

  return (
    <div className='min-w-0 space-y-2'>
      <div className='flex items-center gap-2'>
        <Checkbox
          id='pos-rx-sale'
          checked={!!prescription}
          disabled={disabled}
          onCheckedChange={(v) => setPrescription(v ? EMPTY : undefined)}
        />
        <Label htmlFor='pos-rx-sale' className='font-normal'>Bán thuốc theo đơn</Label>
        {action && <div className='ms-auto shrink-0'>{action}</div>}
      </div>
      {prescription && (
        <div className='grid grid-cols-2 items-end gap-2 rounded-md border p-2'>
          <FieldHint label='Mã đơn thuốc' caption='Mã đơn thuốc' value={prescription.code}>
            <Input
              className='h-8'
              placeholder='Mã đơn thuốc'
              value={prescription.code ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ code: text(e.target.value) })}
            />
          </FieldHint>
          <FieldHint label='Ngày kê đơn (dd/mm/yyyy)' caption='Ngày kê đơn' value={isoToDisplay(prescription.prescribedAt ?? '')}>
            <DateInput
              size='sm'
              aria-label='Ngày kê đơn'
              value={prescription.prescribedAt ?? ''}
              disabled={disabled}
              onChange={(v) => patch({ prescribedAt: text(v) })}
            />
          </FieldHint>
          <FieldHint label='Bác sĩ kê đơn (bắt buộc)' caption='Bác sĩ kê đơn *' value={prescription.doctorName}>
            <Input
              className='h-8'
              placeholder='Bác sĩ kê đơn *'
              value={prescription.doctorName}
              disabled={disabled}
              onChange={(e) => patch({ doctorName: e.target.value })}
            />
          </FieldHint>
          <FieldHint label='Cơ sở khám bệnh' caption='Cơ sở khám bệnh' value={prescription.facility}>
            <Input
              className='h-8'
              placeholder='Cơ sở khám bệnh'
              value={prescription.facility ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ facility: text(e.target.value) })}
            />
          </FieldHint>
          <FieldHint label='Chẩn đoán' caption='Chẩn đoán' value={prescription.diagnosis} className='col-span-2'>
            <Input
              className='h-8'
              placeholder='Chẩn đoán'
              value={prescription.diagnosis ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ diagnosis: text(e.target.value) })}
            />
          </FieldHint>
        </div>
      )}
    </div>
  )
}
