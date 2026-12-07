import { useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LeafletListPager } from './leaflet-list-pager'
import type { PagedList } from './use-paged-list'

type Props<T> = { paged: PagedList<T>; pageSize: number; children: ReactNode; className?: string }

/**
 * Vùng danh sách phân trang chiếm phần còn lại của dialog: danh sách cuộn bên trong, thanh phân trang nằm ngoài vùng cuộn
 * (luôn ở đáy, không nhảy theo số mục của trang). Đổi trang thì cuộn danh sách về đầu.
 */
export function LeafletPagedRegion<T>({ paged, pageSize, children, className }: Props<T>) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const withReset: PagedList<T> = {
    ...paged,
    setPage: (p) => {
      paged.setPage(p)
      if (scrollRef.current) scrollRef.current.scrollTop = 0
    },
  }
  return (
    <div className={cn('flex min-h-64 min-w-0 flex-1 flex-col gap-2 lg:min-h-0', className)}>
      <div ref={scrollRef} className='min-h-0 flex-1 overflow-auto rounded-md border'>{children}</div>
      <LeafletListPager paged={withReset} pageSize={pageSize} className='shrink-0' />
    </div>
  )
}
