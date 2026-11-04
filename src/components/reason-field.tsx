import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** BE (audit v2.1): mọi `reason` ghi nhật ký dài tối đa 500 ký tự. */
export const REASON_MAX = 500

/**
 * Ô "Lý do" ghi vào nhật ký thao tác. `required`: BE bắt buộc 1–500 ký tự (đổi vai trò, sửa quyền vai trò);
 * không thì tuỳ chọn (xoá người dùng/vai trò/chi nhánh, đổi trạng thái người dùng).
 */
export function ReasonField({ value, onChange, required, invalid, placeholder, disabled }: {
  value: string
  onChange: (v: string) => void
  required?: boolean
  /** Đã bấm xác nhận mà còn trống (chỉ có nghĩa khi `required`). */
  invalid?: boolean
  placeholder?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className='space-y-1.5'>
      <div className='flex items-baseline justify-between gap-2'>
        <Label htmlFor={id}>
          Lý do{required ? ' *' : <span className='text-muted-foreground font-normal'> (không bắt buộc)</span>}
        </Label>
        <span className='text-muted-foreground text-xs tabular-nums'>
          {value.length}/{REASON_MAX}
        </span>
      </div>
      <Textarea
        id={id}
        rows={2}
        maxLength={REASON_MAX}
        disabled={disabled}
        aria-invalid={invalid}
        placeholder={placeholder ?? 'Ghi vào nhật ký thao tác'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {invalid && <p className='text-destructive text-sm'>Nhập lý do</p>}
    </div>
  )
}
