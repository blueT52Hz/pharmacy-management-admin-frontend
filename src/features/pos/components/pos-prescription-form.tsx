import { useId, type ReactNode } from 'react'
import { format } from 'date-fns'
import type { SalePrescription } from '@/api/contract'
import { cn } from '@/lib/utils'
import { DateInput, isoToDisplay } from '@/components/date-input'
import { FieldHint } from '@/components/field-hint'
import { Input } from '@/components/ui/input'

/** Một ô có nhãn cố định; nội dung dài bị cắt thì rê chuột xem đủ. */
function Field({ id, label, value, required, className, children }: {
  id: string
  label: string
  value?: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <FieldHint label={label} value={value} onlyWithValue className={cn('min-w-0', className)}>
      <label htmlFor={id} className='text-muted-foreground mb-1 flex text-xs font-medium'>
        <span className='truncate'>{label}</span>
        {required && <span aria-hidden className='text-destructive ms-0.5'>*</span>}
      </label>
      {children}
    </FieldHint>
  )
}

/** Năm ô thông tin đơn thuốc ở khung thanh toán POS. Ô trống gửi undefined, không gửi chuỗi rỗng lên server. */
export function PosPrescriptionForm({ value, onPatch, disabled, doctorRequired }: {
  value: SalePrescription
  onPatch: (patch: Partial<SalePrescription>) => void
  disabled?: boolean
  doctorRequired?: boolean
}) {
  const id = useId()
  const text = (v: string) => (v.trim() ? v : undefined)
  const input = 'bg-background h-8'

  return (
    <div className='bg-muted/40 grid grid-cols-2 items-end gap-x-2 gap-y-2.5 rounded-md border p-2.5'>
      <Field id={`${id}-code`} label='Mã đơn thuốc' value={value.code}>
        <Input
          id={`${id}-code`}
          className={input}
          placeholder='DT-2026-0001'
          maxLength={50}
          value={value.code ?? ''}
          disabled={disabled}
          onChange={(e) => onPatch({ code: text(e.target.value) })}
        />
      </Field>
      <Field id={`${id}-date`} label='Ngày kê đơn' value={isoToDisplay(value.prescribedAt ?? '')}>
        <DateInput
          id={`${id}-date`}
          size='sm'
          aria-label='Ngày kê đơn'
          inputClassName='bg-background'
          max={format(new Date(), 'yyyy-MM-dd')}
          value={value.prescribedAt ?? ''}
          disabled={disabled}
          onChange={(v) => onPatch({ prescribedAt: text(v) })}
        />
      </Field>
      <Field id={`${id}-doctor`} label='Bác sĩ kê đơn' required={doctorRequired} value={value.doctorName}>
        <Input
          id={`${id}-doctor`}
          className={input}
          placeholder='Họ tên bác sĩ'
          maxLength={150}
          aria-required={doctorRequired || undefined}
          value={value.doctorName}
          disabled={disabled}
          onChange={(e) => onPatch({ doctorName: e.target.value })}
        />
      </Field>
      <Field id={`${id}-facility`} label='Cơ sở khám bệnh' value={value.facility}>
        <Input
          id={`${id}-facility`}
          className={input}
          placeholder='Phòng khám, bệnh viện'
          maxLength={200}
          value={value.facility ?? ''}
          disabled={disabled}
          onChange={(e) => onPatch({ facility: text(e.target.value) })}
        />
      </Field>
      <Field id={`${id}-diagnosis`} label='Chẩn đoán' value={value.diagnosis} className='col-span-2'>
        <Input
          id={`${id}-diagnosis`}
          className={input}
          placeholder='Chẩn đoán ghi trên đơn'
          maxLength={500}
          value={value.diagnosis ?? ''}
          disabled={disabled}
          onChange={(e) => onPatch({ diagnosis: text(e.target.value) })}
        />
      </Field>
    </div>
  )
}
