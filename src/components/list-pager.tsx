import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PagedList } from '@/hooks/use-paged-list'
import { Button } from '@/components/ui/button'

/** Thanh phân trang dùng chung; ẩn khi chỉ có một trang. */
export function ListPager<T>({
  paged,
  pageSize,
  className,
}: {
  paged: PagedList<T>
  pageSize: number
  className?: string
}) {
  const { page, pageCount, total, offset, setPage } = paged
  if (pageCount <= 1) return null
  const from = offset + 1
  const to = Math.min(offset + pageSize, total)
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 px-1',
        className
      )}
    >
      <span className='text-xs text-muted-foreground tabular-nums'>
        {from}-{to} / {total}
      </span>
      <div className='flex items-center gap-2'>
        <span className='text-sm font-medium whitespace-nowrap'>
          Trang {page} / {pageCount}
        </span>
        <Button
          type='button'
          variant='outline'
          className='size-8 p-0'
          disabled={page <= 1}
          onClick={() => setPage(1)}
        >
          <span className='sr-only'>Về trang đầu</span>
          <ChevronsLeft className='size-4' />
        </Button>
        <Button
          type='button'
          variant='outline'
          className='size-8 p-0'
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <span className='sr-only'>Về trang trước</span>
          <ChevronLeft className='size-4' />
        </Button>
        <Button
          type='button'
          variant='outline'
          className='size-8 p-0'
          disabled={page >= pageCount}
          onClick={() => setPage(page + 1)}
        >
          <span className='sr-only'>Sang trang sau</span>
          <ChevronRight className='size-4' />
        </Button>
        <Button
          type='button'
          variant='outline'
          className='size-8 p-0'
          disabled={page >= pageCount}
          onClick={() => setPage(pageCount)}
        >
          <span className='sr-only'>Đến trang cuối</span>
          <ChevronsRight className='size-4' />
        </Button>
      </div>
    </div>
  )
}
