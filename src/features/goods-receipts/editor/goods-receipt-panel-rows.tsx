import { CalendarClock } from 'lucide-react'
import type { ReactNode } from 'react'
import { SUPPLIER_PAYMENT_METHOD_LABELS, supplierPaymentMethodSchema, type SupplierPaymentMethod } from '@/api/contract'
import { cn } from '@/lib/utils'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/** Dòng nhãn trái / giá trị phải của panel (KiotViet): nhãn màu chữ thường, 14px. */
export function PanelRow({ label, children, bold }: { label: ReactNode; children: ReactNode; bold?: boolean }) {
  return (
    <div className='flex min-h-9 items-center justify-between gap-2 text-sm'>
      <span className={cn('shrink-0', bold && 'font-semibold')}>{label}</span>
      <div className={cn('flex w-[180px] shrink-0 items-center justify-end tabular-nums', bold && 'text-base font-bold text-[#0070f4]')}>{children}</div>
    </div>
  )
}

/** Giá trị chỉ đọc, căn phải. */
export const FieldBox = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <div className={cn('bg-background flex h-9 w-full items-center justify-end truncate rounded-md border px-2.5', muted && 'text-muted-foreground')}>{children}</div>
)

export const PanelValue = ({ children }: { children: ReactNode }) => <span className='truncate text-end'>{children}</span>

/** Số tiền dạng liên kết xanh (Chi phí nhập…); readOnly → chữ thường. */
export function MoneyLink({ value, disabled, onClick }: { value: number; disabled: boolean; onClick: () => void }) {
  return disabled ? <PanelValue>{money(value)}</PanelValue> : (
    <button type='button' className='bg-background hover:bg-accent h-9 w-full rounded-md border px-2.5 text-end text-[#0070f4]' onClick={onClick}>{money(value)}</button>
  )
}

/**
 * Ngày nhập: hiện chữ dd/MM/yyyy HH:mm (24h, không phụ thuộc locale trình duyệt);
 * ô datetime-local trong suốt phủ lên để vẫn sửa được (bấm mở bộ chọn).
 */
export function ReceiptDateField({ value, onChange, ariaLabel = 'Ngày nhập', min, max }: {
  value: string
  onChange: (v: string) => void
  ariaLabel?: string
  /** Giới hạn ô (vd. ngày chứng từ trả hàng nhập: 7 ngày gần nhất — BE L9). */
  min?: string
  max?: string
}) {
  const text = formatDocDateTime(value ? new Date(value).toISOString() : undefined)
  return (
    <div className='bg-background focus-within:ring-ring/50 relative flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-sm whitespace-nowrap focus-within:ring-[3px]'>
      <CalendarClock className='text-muted-foreground size-4 shrink-0' />
      <span>{text}</span>
      <input type='datetime-local' aria-label={ariaLabel} value={value} min={min} max={max}
        className='absolute inset-0 size-full cursor-pointer opacity-0'
        onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* trình duyệt không hỗ trợ */ } }}
        onChange={(e) => e.target.value && onChange(e.target.value)} />
    </div>
  )
}

/** Hình thức trả NCC (Tiền mặt | Chuyển khoản). */
export function PayMethodSelect({ value, onChange, disabled }: { value: SupplierPaymentMethod; onChange: (v: SupplierPaymentMethod) => void; disabled?: boolean }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(supplierPaymentMethodSchema.parse(v))} disabled={disabled}>
      <SelectTrigger aria-label='Hình thức trả NCC' className='h-7 w-36 gap-1 px-2 text-xs'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {supplierPaymentMethodSchema.options.map((m) => (
          <SelectItem key={m} value={m}>{SUPPLIER_PAYMENT_METHOD_LABELS[m]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
