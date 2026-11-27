import { MapPin, Network } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Tiêu đề nhóm thẻ kèm nhãn phạm vi — mọi nhóm thẻ Tổng quan ghi rõ đang xem chi nhánh nào / Toàn chuỗi. */
export function ScopeHeading({ title, label, chain }: { title: string; label: string; chain: boolean }) {
  return (
    <div className='flex flex-wrap items-center gap-2'>
      <h2 className='text-base font-semibold'>{title}</h2>
      <ScopeTag label={label} chain={chain} />
    </div>
  )
}

/** Nhãn phạm vi nhỏ: Toàn chuỗi tô vàng (cùng màu nhãn ở Header), chi nhánh màu trung tính. */
export function ScopeTag({ label, chain }: { label: string; chain: boolean }) {
  const Icon = chain ? Network : MapPin
  return (
    <span
      data-testid='scope-tag'
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        chain
          ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-400'
          : 'bg-muted text-muted-foreground'
      )}
    >
      <Icon className='size-3' />
      {label}
    </span>
  )
}
