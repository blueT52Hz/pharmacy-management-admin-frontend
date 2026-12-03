import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { SalePrescription } from '@/api/contract'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import { Checkbox } from '@/components/ui/checkbox'
import { isoToDisplay } from '@/components/date-input'
import { Label } from '@/components/ui/label'
import { PosPrescriptionForm } from './pos-prescription-form'

const EMPTY: SalePrescription = { doctorName: '' }

/** Một dòng tóm tắt đơn thuốc đã nhập, hiện khi khung đang thu gọn. */
function summaryOf(rx: SalePrescription): string {
  const main = [rx.code, rx.doctorName.trim() && `BS ${rx.doctorName}`, isoToDisplay(rx.prescribedAt ?? '')]
  return main.filter(Boolean).join(' · ') || rx.facility || rx.diagnosis || ''
}

/**
 * Thông tin đơn thuốc ghi vào hoá đơn. `optional` (chế độ BE): một dòng thu gọn, mọi ô tuỳ chọn.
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
  const value = prescription ?? EMPTY
  const summary = summaryOf(value)
  const expanded = optional ? (opened ?? !!summary) : !!prescription
  const patch = (p: Partial<SalePrescription>) => {
    // Đang gõ thì giữ khung mở, kể cả khi vừa xoá hết chữ.
    setOpened(true)
    setPrescription({ ...value, ...p })
  }

  return (
    <div className='min-w-0 space-y-2'>
      <div className='flex items-center gap-2'>
        {optional ? (
          <button
            type='button'
            aria-expanded={expanded}
            disabled={disabled}
            className='hover:bg-muted/60 focus-visible:ring-ring/50 -ms-1 flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-start transition-colors outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50'
            onClick={() => setOpened(!expanded)}
          >
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', !expanded && '-rotate-90')} />
            <span className='min-w-0'>
              <span className='block font-medium'>Đơn thuốc</span>
              <span className='text-muted-foreground block truncate text-xs'>
                {!expanded && summary ? summary : 'Không bắt buộc'}
              </span>
            </span>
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
        <PosPrescriptionForm value={value} onPatch={patch} disabled={disabled} doctorRequired={!optional} />
      )}
    </div>
  )
}
