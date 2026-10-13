import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/**
 * Panel phải của trang lập chứng từ: nút tròn ở mép (KiotViet) thu gọn để bảng giãn hết chiều ngang.
 * Nhớ trạng thái theo `storageKey`.
 */
export function DocCollapsiblePanel({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(storageKey) === '1' } catch { return false }
  })
  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    try { localStorage.setItem(storageKey, next ? '1' : '0') } catch { /* chỉ là tiện ích */ }
  }
  return (
    <div className={cn('relative flex min-h-0 lg:shrink-0', collapsed && 'lg:w-0')}>
      <Button
        variant='outline'
        size='icon'
        className='absolute top-1/2 -left-4 z-20 hidden size-8 -translate-y-1/2 rounded-full shadow-sm lg:flex'
        aria-label={collapsed ? 'Mở thông tin phiếu' : 'Thu gọn thông tin phiếu'}
        title={collapsed ? 'Mở thông tin phiếu' : 'Thu gọn thông tin phiếu'}
        onClick={toggle}
      >
        {collapsed ? <ChevronLeft className='size-5' /> : <ChevronRight className='size-5' />}
      </Button>
      <div className={cn('flex min-h-0 w-full', collapsed && 'lg:hidden')}>{children}</div>
    </div>
  )
}
