import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  drugSyncWarningTotal,
  isDrugSyncOpen,
  isDrugSyncRunning,
  useDrugSyncRunWarnings,
  type DrugSyncRun,
} from '@/api/hooks/use-drug-sync'
import { getApiError } from '@/lib/get-api-error'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatSyncNum } from '../components/drug-sync-errors'

const PAGE_SIZE = 20

/** Cảnh báo của đợt: danh sách phân trang + tìm kiếm (gọi API warnings, không dùng cột `warnings` bị cắt). */
export function RunWarningsSection({ run }: { run: DrugSyncRun }) {
  const [page, setPage] = useState(1)
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  // Reset về trang 1 khi từ khóa (đã debounce) đổi.
  const [lastSearch, setLastSearch] = useState(search)
  if (search !== lastSearch) {
    setLastSearch(search)
    setPage(1)
  }
  const warningCount = drugSyncWarningTotal(run)
  const { data, isLoading, isFetching, error } = useDrugSyncRunWarnings(
    run.id,
    { page, limit: PAGE_SIZE, search: search || undefined },
    { enabled: warningCount > 0, poll: isDrugSyncRunning(run.status) }
  )
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  // Kẹp trang khi tổng số trang giảm (vd. dữ liệu đổi).
  if (data && page > totalPages) setPage(totalPages)
  // Đợt cũ chỉ lưu tối đa 200 cảnh báo đầu: chỉ báo khi đợt đã kết thúc (đang chạy thì còn ghi thêm).
  const truncated =
    !search &&
    !!data &&
    !isDrugSyncOpen(run.status) &&
    data.total < warningCount

  return (
    <section className='space-y-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h4 className='flex items-center gap-2 text-sm font-semibold'>
          Cảnh báo ({formatSyncNum(warningCount)})
          {isFetching && !isLoading && (
            <Loader2 className='size-4 animate-spin text-muted-foreground' />
          )}
        </h4>
        {warningCount > 0 && (
          <Input
            aria-label='Tìm cảnh báo'
            placeholder='Tìm trong cảnh báo...'
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className='h-8 w-full sm:w-64'
          />
        )}
      </div>
      {run.duplicates > 0 && (
        <p className='text-xs text-muted-foreground'>
          Đã lọc {formatSyncNum(run.duplicates)} id trùng trên nguồn.
        </p>
      )}
      {warningCount === 0 ? (
        <p className='text-sm text-muted-foreground'>Không có cảnh báo.</p>
      ) : error ? (
        <Alert variant='destructive'>
          <AlertDescription>
            {getApiError(error)?.message ?? 'Không tải được cảnh báo'}
          </AlertDescription>
        </Alert>
      ) : isLoading ? (
        <Skeleton className='h-24 w-full' />
      ) : (
        <>
          {truncated && (
            <p className='text-xs text-muted-foreground'>
              Đợt cũ chỉ lưu {formatSyncNum(data.total)} cảnh báo đầu (tổng{' '}
              {formatSyncNum(warningCount)}).
            </p>
          )}
          {data && data.hits.length === 0 ? (
            <p className='text-sm text-muted-foreground'>
              Không có cảnh báo nào khớp.
            </p>
          ) : (
            <ul className='divide-y rounded-md border text-sm'>
              {data?.hits.map((w) => (
                <li key={w.id} className='px-3 py-1.5 break-words'>
                  {w.message}
                </li>
              ))}
            </ul>
          )}
          {data && data.total > 0 && (
            <div className='flex items-center justify-between text-sm'>
              <span className='text-muted-foreground tabular-nums'>
                {formatSyncNum(data.total)} cảnh báo
              </span>
              <div className='flex items-center gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Trước
                </Button>
                <span className='whitespace-nowrap tabular-nums'>
                  Trang {page} / {totalPages}
                </span>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
