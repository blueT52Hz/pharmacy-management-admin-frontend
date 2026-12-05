import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Văn bản dài trong ô bảng: thu gọn `lines` dòng, bấm "Xem thêm" để mở hết. Ngắn thì không hiện nút. */
export function ClampText({ text, lines = 3, className }: { text: string | null; lines?: number; className?: string }) {
  const [open, setOpen] = useState(false)
  if (!text) return <span className='text-muted-foreground'>-</span>
  const long = text.length > lines * 60
  return (
    <div className={cn('text-sm', className)}>
      <p className={cn('break-words whitespace-pre-line', !open && long && 'line-clamp-3')}>{text}</p>
      {long && (
        <button type='button' className='text-primary text-xs hover:underline' onClick={() => setOpen((v) => !v)}>
          {open ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </div>
  )
}
