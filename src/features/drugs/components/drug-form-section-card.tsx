import { useState, type ReactNode } from 'react'
import { ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/**
 * Thẻ có tiêu đề + mô tả, bấm mũi tên để thu gọn (như các khối trong form KiotViet).
 * forceMount: thu gọn chỉ ẩn bằng CSS để ô vẫn đăng ký với react-hook-form và vẫn validate.
 */
export function DrugFormSectionCard({ title, description, action, children, className }: {
  title: string
  description?: string
  /** Nút phụ bên phải tiêu đề. */
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(true)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn('rounded-[8px] border px-3 pt-3 pb-6', className)}>
      <div className='flex items-start gap-3'>
        <div className='min-w-0 flex-1'>
          <h3 className='text-sm font-semibold'>{title}</h3>
          {description && <p className='text-muted-foreground mt-0.5 text-xs'>{description}</p>}
        </div>
        {action}
        <CollapsibleTrigger
          type='button'
          aria-label={open ? `Thu gọn ${title}` : `Mở rộng ${title}`}
          className='text-muted-foreground hover:text-foreground rounded p-0.5'
        >
          <ChevronUp className={cn('size-4 transition-transform', !open && 'rotate-180')} />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent forceMount className='pt-3 data-[state=closed]:hidden'>
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
