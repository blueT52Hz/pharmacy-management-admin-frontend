import { useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

const fmt = (n: number) => new Intl.NumberFormat('vi-VN').format(n)

/**
 * Ô giá chung sửa tại chỗ: luôn hiện số có phân cách nghìn, kể cả lúc đang gõ.
 * Lưu khi blur/Enter, Esc huỷ, xoá trắng = huỷ, 0 bị chặn (giá tối thiểu 1 đồng).
 * Lỗi lưu → ô hiện lại giá cũ (thông báo do caller hiện).
 */
export function PriceCellInput({ value, onCommit }: { value: number; onCommit: (next: number) => Promise<void> }) {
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
    if (raw === '') return
    const next = Number(raw)
    if (!Number.isSafeInteger(next)) return
    if (next === 0) {
      toast.error('Giá tối thiểu là 1 đồng')
      return
    }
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
    <div className='-me-2 flex items-center justify-end'>
      <div className='relative w-28'>
        <Input
          inputMode='numeric'
          aria-label='Giá'
          // Ô "ẩn": bình thường trông như chữ trong bảng (không lưới hộp), rê chuột/đang sửa mới hiện viền.
          // pe-2 = padding ô bảng → số thẳng hàng với ô chỉ xem.
          className={cn(
            'h-8 border-transparent bg-transparent pe-2 text-end font-medium tabular-nums shadow-none dark:bg-transparent',
            'hover:border-input hover:bg-background focus-visible:bg-background',
            saving && 'pe-7'
          )}
          disabled={saving}
          // Đang gõ vẫn hiện dấu chấm nghìn (180.000); state `editing` giữ chữ số thô để lưu.
          value={editing !== null ? (editing === '' ? '' : fmt(Number(editing))) : fmt(value)}
          onFocus={() => setEditing(String(value))}
          // Tối đa 10 chữ số.
          onChange={(e) => setEditing(e.target.value.replace(/\D/g, '').slice(0, 10))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              cancelled.current = true
              e.currentTarget.blur()
            }
          }}
        />
        {saving && <Loader2 className='absolute top-2 right-2 size-4 animate-spin text-muted-foreground' />}
      </div>
    </div>
  )
}
