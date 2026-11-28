import type { ReactNode } from 'react'
import { SUPPLIER_PAYMENT_METHOD_LABELS, supplierPaymentMethodSchema, type SupplierPaymentMethod } from '@/api/contract'
import { cn } from '@/lib/utils'
import { DateTimeInput } from '@/components/date-time-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')

/** Dòng nhãn trái / giá trị phải của panel (KiotViet): nhãn màu chữ thường, 14px. */
export function PanelRow({ label, children, bold }: { label: ReactNode; children: ReactNode; bold?: boolean }) {
  return (
    <div className='flex min-h-9 items-center justify-between gap-2 text-sm'>
      <span className={cn('min-w-0 flex-1', bold && 'font-semibold')}>{label}</span>
      <div className={cn('flex w-[180px] shrink-0 items-center justify-end tabular-nums', bold && 'text-base font-bold text-[#0070f4]')}>{children}</div>
    </div>
  )
}

/** Giá trị chỉ đọc, căn phải. */
export const FieldBox = ({ children, muted }: { children: ReactNode; muted?: boolean }) => (
  <div className={cn('bg-background flex h-9 w-full items-center justify-end truncate rounded-md border px-2.5', muted && 'text-muted-foreground')}>{children}</div>
)

/** Giá trị trần: lùi `pe-[11px]` (= viền + px-2.5 của ô) để chữ số thẳng mép phải với các ô nhập trong cột. */
export const PanelValue = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn('truncate pe-[11px] text-end', className)}>{children}</span>
)

/** Số tiền dạng liên kết xanh (Chi phí nhập…); readOnly → chữ thường. */
export function MoneyLink({ value, disabled, onClick }: { value: number; disabled: boolean; onClick: () => void }) {
  return disabled ? <PanelValue>{money(value)}</PanelValue> : (
    <button type='button' className='bg-background hover:bg-accent h-9 w-full rounded-md border px-2.5 text-end text-[#0070f4]' onClick={onClick}>{money(value)}</button>
  )
}

/** Ngày nhập (dd/mm/yyyy hh:mm, gõ được hoặc chọn lịch) — cao h-8 khớp ô chọn người nhập bên cạnh. */
export function ReceiptDateField({ value, onChange, ariaLabel = 'Ngày nhập', min, max }: {
  value: string
  onChange: (v: string) => void
  ariaLabel?: string
  /** Giới hạn ô (vd. ngày chứng từ trả hàng nhập: 7 ngày gần nhất — BE L9). Gõ tay ngoài khoảng vẫn phát giá trị để DocDateIssue báo lý do. */
  min?: string
  max?: string
}) {
  return (
    <DateTimeInput size='sm' className='w-44 shrink-0' aria-label={ariaLabel} value={value} min={min} max={max}
      onChange={(v) => v && onChange(v)} />
  )
}

/** Hình thức trả NCC (Tiền mặt | Chuyển khoản) — dòng riêng của panel, cao h-9 như các ô trong cột giá trị. */
export function PayMethodSelect({ value, onChange, disabled }: { value: SupplierPaymentMethod; onChange: (v: SupplierPaymentMethod) => void; disabled?: boolean }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(supplierPaymentMethodSchema.parse(v))} disabled={disabled}>
      <SelectTrigger aria-label='Hình thức trả NCC' className='bg-background w-full px-2.5'>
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
