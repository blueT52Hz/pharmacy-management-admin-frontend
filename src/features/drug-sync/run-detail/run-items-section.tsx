import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  DRUG_SYNC_ITEM_ACTION_LABELS,
  isDrugSyncRunning,
  useDrugSyncRunItems,
  type DrugSyncItemAction,
  type DrugSyncRun,
} from '@/api/hooks/use-drug-sync'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatSyncNum } from '../components/drug-sync-errors'

const PAGE_SIZE = 20

const ACTION_CLASS: Record<DrugSyncItemAction, string> = {
  INSERTED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  UPDATED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  PROMOTED: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400',
  UNCHANGED: 'border-border bg-muted text-muted-foreground',
  DEACTIVATED: 'border-destructive/30 bg-destructive/10 text-destructive',
}

const DRUG_TABS: { value?: DrugSyncItemAction; label: string }[] = [
  { value: undefined, label: 'Tất cả' },
  { value: 'INSERTED', label: 'Thêm mới' },
  { value: 'UPDATED', label: 'Cập nhật' },
  { value: 'PROMOTED', label: 'Gắn vào thuốc tự thêm' },
  { value: 'DEACTIVATED', label: 'Ngừng hiệu lực' },
  { value: 'UNCHANGED', label: 'Không đổi' },
]

const UNIT_TABS = DRUG_TABS.filter((t) => t.value !== 'PROMOTED')

interface RunItemsSectionProps {
  run: DrugSyncRun
  action?: DrugSyncItemAction
  onActionChange: (action: DrugSyncItemAction | undefined) => void
}

/** Danh sách thuốc / đơn vị đã đồng bộ trong đợt (mới ghi trước, phân trang 20, poll trang 1 khi đang chạy). */
export function RunItemsSection({ run, action, onActionChange }: RunItemsSectionProps) {
  const [pageState, setPageState] = useState<{ action?: DrugSyncItemAction; page: number }>({ action, page: 1 })
  const page = pageState.action === action ? pageState.page : 1
  const setPage = (next: number | ((prev: number) => number)) =>
    setPageState((prev) => {
      const current = prev.action === action ? prev.page : 1
      return { action, page: typeof next === 'function' ? next(current) : next }
    })
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)

  const isUnits = run.kind === 'UNITS'
  const running = isDrugSyncRunning(run.status)
  const fetchingDrugs = !isUnits && (run.status === 'QUEUED' || run.status === 'FETCHING')
  const { data, isLoading, isFetching, error } = useDrugSyncRunItems(
    run.id,
    { action, search: search || undefined, page, limit: PAGE_SIZE },
    { enabled: !run.itemsPurged, poll: running }
  )

  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const counts = data?.counts ?? {}
  const allCount = Object.values(counts).reduce((sum, n) => sum + n, 0)
  const tabs = isUnits ? UNIT_TABS : DRUG_TABS

  return (
    <section className='space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>
          {isUnits ? 'Danh sách đơn vị tính đã đồng bộ' : 'Danh sách thuốc đã đồng bộ'}
        </h3>
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
      </div>

      {run.itemsPurged ? (
        <Alert>
          <AlertDescription>
            Danh sách chi tiết đã được dọn sau thời hạn lưu giữ theo cấu hình. Các con số vẫn được giữ nguyên.
          </AlertDescription>
        </Alert>
      ) : fetchingDrugs ? (
        <Alert>
          <AlertDescription>
            Đang tải dữ liệu nguồn (trang {formatSyncNum(run.pagesDone)} /{' '}
            {run.pagesTotal > 0 ? formatSyncNum(run.pagesTotal) : '?'}). Danh sách sẽ hiện khi bắt đầu ghi danh mục.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className='flex flex-wrap items-center gap-1.5'>
            {tabs.map((tab) => {
              const count = tab.value ? (counts[tab.value] ?? 0) : allCount
              const active = action === tab.value
              return (
                <button
                  key={tab.label}
                  type='button'
                  onClick={() => {
                    onActionChange(tab.value)
                    setPage(1)
                  }}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background hover:bg-accent text-foreground'
                  )}
                >
                  {tab.label} <span className='opacity-80 tabular-nums'>({formatSyncNum(count)})</span>
                </button>
              )
            })}
            <Input
              aria-label={isUnits ? 'Tìm đơn vị' : 'Tìm thuốc trong đợt'}
              placeholder={isUnits ? 'Tìm mã, tên đơn vị...' : 'Tìm mã DQG, tên thuốc, số ĐK...'}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                setPage(1)
              }}
              className='ms-auto h-8 w-full sm:w-64'
            />
          </div>

          {error ? (
            <Alert variant='destructive'>
              <AlertDescription>{getApiError(error)?.message ?? 'Không tải được danh sách chi tiết'}</AlertDescription>
            </Alert>
          ) : (
            <div className='overflow-x-auto rounded-md border'>
              <Table className={isUnits ? 'min-w-2xl' : 'min-w-4xl'}>
                <TableHeader>
                  {isUnits ? (
                    <TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>Tên đơn vị</TableHead>
                      <TableHead>Kết quả</TableHead>
                      <TableHead>Đơn vị nội bộ đã ghép</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  ) : (
                    <TableRow>
                      <TableHead>Mã DQG</TableHead>
                      <TableHead>Tên thuốc</TableHead>
                      <TableHead>Số ĐK</TableHead>
                      <TableHead>Kết quả</TableHead>
                      <TableHead>Cột thay đổi</TableHead>
                      <TableHead className='text-end'>Xung đột</TableHead>
                      <TableHead>Trạng thái hiện tại</TableHead>
                    </TableRow>
                  )}
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={isUnits ? 5 : 7}>
                          <Skeleton className='h-7 w-full' />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={isUnits ? 5 : 7} className='text-muted-foreground h-20 text-center'>
                        Chưa có dòng nào khớp bộ lọc.
                      </TableCell>
                    </TableRow>
                  ) : isUnits ? (
                    rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className='font-mono text-xs'>{row.code}</TableCell>
                        <TableCell className='font-medium'>{row.unit?.name ?? row.code}</TableCell>
                        <TableCell>
                          <Badge variant='outline' className={ACTION_CLASS[row.action]}>
                            {DRUG_SYNC_ITEM_ACTION_LABELS[row.action]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {!row.unit || row.unit.mappedUnits.length === 0 ? (
                            <span className='text-muted-foreground'>Chưa ghép</span>
                          ) : (
                            row.unit.mappedUnits.map((m) => m.name).join(', ')
                          )}
                        </TableCell>
                        <TableCell>
                          {row.unit?.isActive ? (
                            <Badge variant='outline' className='border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'>
                              Hiệu lực
                            </Badge>
                          ) : (
                            <Badge variant='outline' className='text-muted-foreground'>Ngừng</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className='font-mono text-xs whitespace-nowrap'>{row.code}</TableCell>
                        <TableCell className='max-w-64 font-medium'>{row.drug?.name ?? '—'}</TableCell>
                        <TableCell className='whitespace-nowrap'>{row.drug?.registrationNumber ?? '—'}</TableCell>
                        <TableCell>
                          <Badge variant='outline' className={ACTION_CLASS[row.action]}>
                            {DRUG_SYNC_ITEM_ACTION_LABELS[row.action]}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-muted-foreground max-w-60 text-xs'>
                          {(row.action === 'UPDATED' || row.action === 'PROMOTED') && row.changedFieldLabels.length > 0
                            ? row.changedFieldLabels.join(', ')
                            : '—'}
                        </TableCell>
                        <TableCell className='text-end tabular-nums'>
                          {row.conflictCount > 0 ? (
                            <Badge variant='outline' className='border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'>
                              {row.conflictCount}
                            </Badge>
                          ) : (
                            '0'
                          )}
                        </TableCell>
                        <TableCell>
                          {row.drug?.status === 'ACTIVE' ? (
                            <Badge variant='outline' className='border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'>
                              Hiệu lực
                            </Badge>
                          ) : (
                            <Badge variant='outline' className='text-muted-foreground'>Ngừng</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {!error && data && data.total > 0 && (
            <div className='flex items-center justify-between text-sm'>
              <span className='text-muted-foreground tabular-nums'>{formatSyncNum(data.total)} dòng</span>
              <div className='flex items-center gap-2'>
                <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Trước
                </Button>
                <span className='tabular-nums'>
                  Trang {page} / {totalPages}
                </span>
                <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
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
