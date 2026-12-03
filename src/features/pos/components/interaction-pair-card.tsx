import { ChevronRight, CircleCheck } from 'lucide-react'
import { INTERACTION_KIND_LABELS, INTERACTION_SEVERITY_LABELS, type InteractionWarning } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { SEVERITY_ICONS } from '@/components/interaction-warning-list'

type Props = {
  warning: InteractionWarning
  /** Các thuốc mua cho người khác nhau: hiển thị nhạt, chỉ để lưu ý. */
  risk: boolean
  /** Tên thuốc kèm người mua cho (chỉ dùng cho thẻ nguy cơ). */
  buyers: string
  /** Cặp cần duyệt (nghiêm trọng, thật). */
  required: boolean
  approved: boolean
  approverName?: string
  /** Không có = người dùng không có quyền bán, ẩn nút. */
  onApprove?: () => void
}

/** Một cặp cảnh báo trong ngăn chi tiết, nút duyệt nằm ở phần đầu thẻ. */
export function InteractionPairCard({ warning: w, risk, buyers, required, approved, approverName, onApprove }: Props) {
  const Icon = SEVERITY_ICONS[w.severity]
  const tone = risk
    ? 'border-destructive/30 text-muted-foreground border-dashed'
    : w.severity === 'major'
      ? 'border-destructive/50 bg-destructive/5'
      : w.severity === 'moderate'
        ? 'border-amber-500/50 bg-amber-500/5'
        : 'bg-muted/40'
  return (
    <Collapsible className={cn('flex flex-col gap-2 rounded-md border p-3 text-sm', tone)}>
      {/* Nút duyệt nằm ngoài nút thu gọn: thu gọn thẻ vẫn duyệt được. */}
      <div className='flex flex-wrap items-center gap-1.5'>
        <CollapsibleTrigger className='group flex cursor-pointer flex-wrap items-center gap-1.5 text-left'>
          <ChevronRight className='size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90' aria-hidden />
          <Icon className='size-4 shrink-0' aria-hidden />
          <Badge variant='outline'>{INTERACTION_KIND_LABELS[w.kind]}</Badge>
          <Badge variant='outline'>
            {risk ? `Nguy cơ - mức gốc: ${INTERACTION_SEVERITY_LABELS[w.severity]}` : INTERACTION_SEVERITY_LABELS[w.severity]}
          </Badge>
        </CollapsibleTrigger>
        <div className='ms-auto'>
          {required && approved && (
            <span className='flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400'>
              <CircleCheck className='size-4' /> Đã duyệt{approverName ? ` - ${approverName}` : ''}
            </span>
          )}
          {required && !approved && onApprove && (
            <Button type='button' size='sm' variant='destructive' onClick={onApprove}>Duyệt</Button>
          )}
        </div>
      </div>
      <CollapsibleTrigger className='text-foreground block w-full cursor-pointer text-left font-medium'>
        {w.drugNames.join(' + ')}
      </CollapsibleTrigger>
      <CollapsibleContent className='space-y-2'>
        {risk && <p className='text-xs'>Mua cho người khác nhau: {buyers}. Chỉ đáng lo nếu cùng một người dùng.</p>}
        <p><span className='font-medium'>Tương tác: </span>{w.description}</p>
        <p><span className='font-medium'>Xử trí: </span>{w.recommendation}</p>
        <p className='text-muted-foreground text-xs'>Nguồn: {w.reference}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}
