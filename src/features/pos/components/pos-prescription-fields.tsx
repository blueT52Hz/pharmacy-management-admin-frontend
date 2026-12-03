import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { SalePrescription } from '@/api/contract'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { Checkbox } from '@/components/ui/checkbox'
import { DateInput, isoToDisplay } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FieldHint } from '@/components/field-hint'

const EMPTY: SalePrescription = { doctorName: '' }

/**
 * Thông tin đơn thuốc ghi vào hoá đơn. `optional` (chế độ BE, PHA-51): một dòng thu gọn, mọi ô tuỳ chọn.
 * Không `optional`: ô tích "Bán thuốc theo đơn" kiểu KiotViet nhà thuốc, bác sĩ kê đơn bắt buộc.
 */
export function PosPrescriptionFields({ disabled, action, optional }: {
  disabled?: boolean
  /** Nút đặt bên phải hàng tiêu đề (vd "Thông tin bệnh nhân"). */
  action?: ReactNode
  optional?: boolean
}) {
  const prescription = useCartStore((s) => s.prescription)
  const setPrescription = useCartStore((s) => s.setPrescription)
  // null = người bán chưa bấm: tự mở khi hoá đơn đã có dữ liệu đơn thuốc.
  const [opened, setOpened] = useState<boolean | null>(null)
  const hasData = Object.values(prescription ?? {}).some((v) => typeof v === 'string' && v.trim())
  const expanded = optional ? (opened ?? hasData) : !!prescription
  const value = prescription ?? EMPTY
  const patch = (p: Partial<SalePrescription>) => {
    // Đang gõ thì giữ khung mở, kể cả khi vừa xoá hết chữ.
    setOpened(true)
    setPrescription({ ...value, ...p })
  }
  // Ô trống gửi undefined, không gửi chuỗi rỗng lên server.
  const text = (v: string) => (v.trim() ? v : undefined)
  const doctorLabel = optional ? 'Bác sĩ kê đơn' : 'Bác sĩ kê đơn *'

  return (
    <div className='min-w-0 space-y-2'>
      <div className='flex items-center gap-2'>
        {optional ? (
          <button type='button' aria-expanded={expanded} disabled={disabled}
            className='flex min-w-0 items-center gap-1.5 text-start' onClick={() => setOpened(!expanded)}>
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', !expanded && '-rotate-90')} />
            <span>Đơn thuốc <span className='text-muted-foreground'>(không bắt buộc)</span></span>
          </button>
        ) : (
          <>
            <Checkbox
              id='pos-rx-sale'
              checked={!!prescription}
              disabled={disabled}
              onCheckedChange={(v) => setPrescription(v ? EMPTY : undefined)}
            />
            <Label htmlFor='pos-rx-sale' className='font-normal'>Bán thuốc theo đơn</Label>
          </>
        )}
        {action && <div className='ms-auto shrink-0'>{action}</div>}
      </div>
      {expanded && (
        <div className='grid grid-cols-2 items-end gap-2 rounded-md border p-2'>
          <FieldHint label='Mã đơn thuốc' caption='Mã đơn thuốc' value={value.code}>
            <Input
              className='h-8'
              placeholder='Mã đơn thuốc'
              maxLength={optional ? 50 : undefined}
              value={value.code ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ code: text(e.target.value) })}
            />
          </FieldHint>
          <FieldHint label='Ngày kê đơn (dd/mm/yyyy)' caption='Ngày kê đơn' value={isoToDisplay(value.prescribedAt ?? '')}>
            <DateInput
              size='sm'
              aria-label='Ngày kê đơn'
              value={value.prescribedAt ?? ''}
              disabled={disabled}
              onChange={(v) => patch({ prescribedAt: text(v) })}
            />
          </FieldHint>
          <FieldHint label={optional ? 'Bác sĩ kê đơn' : 'Bác sĩ kê đơn (bắt buộc)'} caption={doctorLabel} value={value.doctorName}>
            <Input
              className='h-8'
              placeholder={doctorLabel}
              maxLength={optional ? 150 : undefined}
              value={value.doctorName}
              disabled={disabled}
              onChange={(e) => patch({ doctorName: e.target.value })}
            />
          </FieldHint>
          <FieldHint label='Cơ sở khám bệnh' caption='Cơ sở khám bệnh' value={value.facility}>
            <Input
              className='h-8'
              placeholder='Cơ sở khám bệnh'
              value={value.facility ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ facility: text(e.target.value) })}
            />
          </FieldHint>
          <FieldHint label='Chẩn đoán' caption='Chẩn đoán' value={value.diagnosis} className='col-span-2'>
            <Input
              className='h-8'
              placeholder='Chẩn đoán'
              value={value.diagnosis ?? ''}
              disabled={disabled}
              onChange={(e) => patch({ diagnosis: text(e.target.value) })}
            />
          </FieldHint>
        </div>
      )}
    </div>
  )
}
