import { useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

const fmt = (n: number) => new Intl.NumberFormat('vi-VN').format(n)

/**
 * Ô giá sửa tại chỗ: hiện số có phân cách nghìn, khi focus chỉ còn chữ số.
 * Lưu khi blur/Enter, Esc huỷ. Lỗi → trả về giá cũ (thông báo do caller hiện).
 * allowEmpty: xoá trắng = gửi null (bỏ khỏi bảng); không cho phép thì xoá trắng = huỷ.
 */
export function PriceCellInput({ value, placeholder, allowEmpty, belowCost, onCommit }: {
  value: number | null
  placeholder?: number
  allowEmpty: boolean
  belowCost?: boolean
  onCommit: (next: number | null) => Promise<void>
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Esc rồi blur chạy trong cùng tick: state `editing` chưa kịp về null → dùng cờ ref để huỷ chắc chắn.
  const cancelled = useRef(false)

  const commit = async () => {
    if (cancelled.current) {
      cancelled.current = false
      setEditing(null)
      return
    }
    if (editing === null) return
    const raw = editing.trim()
    setEditing(null)
    const next = raw === '' ? null : Number(raw)
    if (next === null && !allowEmpty) return
    if (next !== null && !Number.isSafeInteger(next)) return
    if (next === value) return
    setSaving(true)
    try {
      await onCommit(next)
    } catch {
      /* caller đã toast; ô hiện lại value cũ */
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='relative -me-2 ms-auto w-28'>
      <Input
        inputMode='numeric'
        aria-label='Giá'
        title={belowCost ? 'Thấp hơn giá vốn' : undefined}
        // Ô "ẩn": bình thường trông như chữ trong bảng (không lưới hộp), rê chuột/đang sửa mới hiện viền.
        // pe-2 = padding ô bảng → số thẳng hàng với cột Giá vốn/Giá nhập cuối. Ô trống: placeholder rất nhạt.
        className={cn(
          'h-8 border-transparent bg-transparent pe-2 text-end font-medium tabular-nums shadow-none dark:bg-transparent',
          'hover:border-input hover:bg-background focus-visible:bg-background',
          'placeholder:text-muted-foreground/40 placeholder:font-normal',
          belowCost && 'text-destructive',
          saving && 'pe-7'
        )}
        disabled={saving}
        value={editing ?? (value === null ? '' : fmt(value))}
        placeholder={placeholder === undefined ? undefined : fmt(placeholder)}
        onFocus={() => setEditing(value === null ? '' : String(value))}
        onChange={(e) => setEditing(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            cancelled.current = true
            e.currentTarget.blur()
          }
        }}
      />
      {saving && <Loader2 className='text-muted-foreground absolute top-2 right-2 size-4 animate-spin' />}
    </div>
  )
}
