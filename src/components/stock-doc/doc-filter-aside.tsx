import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

/** Cột lọc trái (lg+), thu gọn được, nhớ trạng thái theo `storageKey` — khuôn PriceBookFilterPanel. */
export function DocFilterAside({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(storageKey) === '1' } catch { return false }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem(storageKey, next ? '1' : '0') } catch { /* chỉ là tiện ích */ }
  }
  return (
    <aside className={cn('relative hidden min-h-0 shrink-0 flex-col transition-[width] lg:flex', collapsed ? 'w-0' : 'w-64')}>
      <Button
        variant='outline'
        size='icon'
        className='absolute top-1/2 -right-6 z-20 size-8 -translate-y-1/2 rounded-full shadow-sm'
        aria-label={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        title={collapsed ? 'Mở bộ lọc' : 'Thu gọn bộ lọc'}
        onClick={toggle}
      >
        {collapsed ? <ChevronRight className='size-5' /> : <ChevronLeft className='size-5' />}
      </Button>
      <ScrollArea className={cn('min-h-0 flex-1 pe-2.5 [&_[data-slot=scroll-area-scrollbar]]:w-1.5', collapsed && 'invisible')}>
        {children}
      </ScrollArea>
    </aside>
  )
}
