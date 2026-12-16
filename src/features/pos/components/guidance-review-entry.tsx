import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'

type Props = {
  label: string
  text: string
  hidden: boolean
  edited: boolean
  onToggle: () => void
  onText: (text: string) => void
}

/**
 * Một mục hướng dẫn: hộp "hiện trên trang khách" + 2 dòng tóm tắt. Nội dung y khoa thường rất dài nên ô sửa chỉ mở khi
 * bấm "Sửa", để nhân viên lướt được toàn bộ danh sách trước khi in.
 */
export function GuidanceReviewEntry({ label, text, hidden, edited, onToggle, onText }: Props) {
  const id = useId()
  const [editing, setEditing] = useState(false)

  return (
    <div className='flex items-start gap-3 py-3'>
      <Checkbox id={id} className='mt-0.5' checked={!hidden} onCheckedChange={onToggle} />
      <div className='min-w-0 flex-1 space-y-1.5'>
        <label
          htmlFor={id}
          className={cn('block cursor-pointer text-sm font-medium', hidden && 'text-muted-foreground line-through')}
        >
          {label}
          {edited && <span className='ms-2 text-xs font-normal text-amber-600'>(đã sửa)</span>}
        </label>
        {editing && !hidden ? (
          <Textarea
            autoFocus
            aria-label={`Nội dung: ${label}`}
            value={text}
            maxLength={2000}
            className='max-h-60'
            onChange={(e) => onText(e.target.value)}
          />
        ) : (
          <p className={cn('line-clamp-2 text-sm text-muted-foreground', hidden && 'opacity-50')}>{text}</p>
        )}
      </div>
      {!hidden && (
        <Button
          type='button'
          variant='ghost'
          size='sm'
          aria-expanded={editing}
          aria-label={`${editing ? 'Thu gọn' : 'Sửa'} ${label}`}
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? 'Thu gọn' : 'Sửa'}
        </Button>
      )}
    </div>
  )
}
