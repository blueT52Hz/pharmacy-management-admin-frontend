import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  DRUG_SYNC_ITEM_ACTION_LABELS,
  isDrugSyncRunning,
  useDrugSyncRunItems,
  type DrugSyncItemAction,
  type DrugSyncRun,
  type DrugSyncRunItem,
  type DrugSyncUnitMapping,
} from '@/api/hooks/use-drug-sync'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  CONFLICT_LIVE_HINT,
  formatSyncNum,
  isConflictCountLive,
  pendingConflictCount,
} from '../components/drug-sync-errors'
import { RunConflictsSection } from './run-conflicts-section'
import { changedFieldList } from './run-item-changes'
import { RunItemDetailDialog } from './run-item-detail-dialog'

const PAGE_SIZE = 20

const ACTION_CLASS: Record<DrugSyncItemAction, string> = {
  INSERTED:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  UPDATED: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  PROMOTED:
    'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400',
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

const MAPPING_TABS: {
  value: DrugSyncUnitMapping
  label: string
  hint?: string
}[] = [
  { value: 'LINKED', label: 'Tự ghép theo tên' },
  { value: 'CREATED', label: 'Tự tạo đơn vị nội bộ' },
  { value: 'UNMAPPED', label: 'Chưa ghép', hint: 'Theo trạng thái hiện tại' },
]

const CHIP_CLASS =
  'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors'
const CHIP_IDLE = 'border-border bg-background hover:bg-accent text-foreground'
const CHIP_ACTIVE = 'border-primary bg-primary text-primary-foreground'

/** Vùng hiển thị: bảng thuốc/đơn vị hoặc danh sách xung đột (không thuộc enum action gửi BE). */
type View = 'items' | 'conflicts'

interface RunItemsSectionProps {
  run: DrugSyncRun
  latestDrugRunId?: string | null
  onOpenRun: (runId: string) => void
  onRefetchRun: () => void
}

/** Danh sách thuốc / đơn vị đã đồng bộ trong đợt (mới ghi trước, phân trang 20, poll trang 1 khi đang chạy). */
export function RunItemsSection({
  run,
  latestDrugRunId,
  onOpenRun,
  onRefetchRun,
}: RunItemsSectionProps) {
  // Component được key theo run.id nên đổi run tự reset về "Tất cả", trang 1.
  const [view, setView] = useState<View>('items')
  const [action, setAction] = useState<DrugSyncItemAction | undefined>()
  const [mapping, setMapping] = useState<DrugSyncUnitMapping | undefined>()
  const [page, setPage] = useState(1)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)

  const isUnits = run.kind === 'UNITS'
  const running = isDrugSyncRunning(run.status)
  const waitingStart = !isUnits && run.status === 'QUEUED'
  const showConflicts = !isUnits && view === 'conflicts'
  const itemsEnabled = !run.itemsPurged && !waitingStart
  // Bảng: dùng đúng bộ lọc/trang người dùng chọn. Tắt khi xem xung đột nên data cũ (giữ bởi keepPreviousData)
  // luôn là của truy vấn bảng, không bao giờ lẫn với truy vấn đếm limit 1.
  const list = useDrugSyncRunItems(
    run.id,
    {
      action,
      mapping: isUnits ? mapping : undefined,
      search: search || undefined,
      page,
      limit: PAGE_SIZE,
    },
    { enabled: itemsEnabled && !showConflicts, poll: running }
  )
  // Xem xung đột: chỉ lấy số đếm chip (BE tính counts toàn đợt, không phụ thuộc action/search), 1 dòng, query key riêng.
  const countOnly = useDrugSyncRunItems(
    run.id,
    { page: 1, limit: 1 },
    { enabled: itemsEnabled && showConflicts, poll: running }
  )
  const { data, isLoading, isFetching, error } = list
  const countData = showConflicts ? (countOnly.data ?? data) : data

  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const counts = countData?.counts ?? {}
  const allCount = Object.values(counts).reduce((sum, n) => sum + n, 0)
  const tabs = isUnits ? UNIT_TABS : DRUG_TABS
  const totalConflicts = pendingConflictCount(run)
  // Đợt cũ có ghép/tạo nhưng không lưu chi tiết: chip lấy số của run, danh sách thay bằng thông báo.
  const tracked = countData?.unitMappingTracked !== false
  const mappingCount = (m: DrugSyncUnitMapping) =>
    !tracked && m === 'LINKED'
      ? run.unitsLinked
      : !tracked && m === 'CREATED'
        ? run.unitsCreated
        : (countData?.unitMappingCounts?.[m] ?? 0)
  const untrackedSelected =
    !tracked && (mapping === 'LINKED' || mapping === 'CREATED')
  const pickAction = (next: DrugSyncItemAction | undefined) => {
    setView('items')
    setAction(next)
    setMapping(undefined)
    setPage(1)
  }
  const pickMapping = (next: DrugSyncUnitMapping) => {
    setAction(undefined)
    setMapping(next)
    setPage(1)
  }

  return (
    <section className='min-w-0 space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>
          {isUnits
            ? 'Danh sách đơn vị tính đã đồng bộ'
            : 'Danh sách thuốc đã đồng bộ'}
        </h3>
        {isFetching && !isLoading && (
          <Loader2 className='size-4 animate-spin text-muted-foreground' />
        )}
      </div>

      {run.itemsPurged ? (
        <>
          <Alert>
            <AlertDescription>
              Danh sách chi tiết đã được dọn sau thời hạn lưu giữ theo cấu hình.
              Các con số vẫn được giữ nguyên.
            </AlertDescription>
          </Alert>
          {!isUnits && (
            <RunConflictsSection
              run={run}
              latestDrugRunId={latestDrugRunId}
              onOpenRun={onOpenRun}
              onRefetchRun={onRefetchRun}
            />
          )}
        </>
      ) : (
        <>
          <div className='flex flex-col gap-2 sm:flex-row sm:items-start'>
            <div className='flex min-w-0 flex-1 flex-wrap gap-1.5'>
              {!waitingStart &&
                tabs.map((tab) => {
                  const count = tab.value ? (counts[tab.value] ?? 0) : allCount
                  const active =
                    !showConflicts && action === tab.value && !mapping
                  return (
                    <button
                      key={tab.label}
                      type='button'
                      onClick={() => pickAction(tab.value)}
                      className={cn(
                        CHIP_CLASS,
                        active ? CHIP_ACTIVE : CHIP_IDLE
                      )}
                    >
                      {tab.label}{' '}
                      <span className='tabular-nums opacity-80'>
                        ({formatSyncNum(count)})
                      </span>
                    </button>
                  )
                })}
              {isUnits &&
                MAPPING_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    type='button'
                    title={tab.hint}
                    onClick={() => pickMapping(tab.value)}
                    className={cn(
                      CHIP_CLASS,
                      mapping === tab.value ? CHIP_ACTIVE : CHIP_IDLE
                    )}
                  >
                    {tab.label}{' '}
                    <span className='tabular-nums opacity-80'>
                      ({formatSyncNum(mappingCount(tab.value))})
                    </span>
                    {tab.hint && (
                      <span className='ms-1 text-[10px] font-normal opacity-70'>
                        · {tab.hint.toLowerCase()}
                      </span>
                    )}
                  </button>
                ))}
              {!isUnits && (
                <button
                  type='button'
                  aria-pressed={showConflicts}
                  title={isConflictCountLive(run) ? CONFLICT_LIVE_HINT : undefined}
                  onClick={() => setView('conflicts')}
                  className={cn(
                    CHIP_CLASS,
                    totalConflicts > 0
                      ? showConflicts
                        ? 'border-destructive bg-destructive text-white'
                        : 'border-destructive/50 bg-background text-destructive hover:bg-destructive/10'
                      : showConflicts
                        ? CHIP_ACTIVE
                        : CHIP_IDLE
                  )}
                >
                  Xung đột{' '}
                  <span className='tabular-nums opacity-80'>
                    ({formatSyncNum(totalConflicts)})
                  </span>
                </button>
              )}
            </div>
            {!showConflicts && !waitingStart && (
              <Input
                aria-label={isUnits ? 'Tìm đơn vị' : 'Tìm thuốc trong đợt'}
                placeholder={
                  isUnits
                    ? 'Tìm mã, tên đơn vị...'
                    : 'Tìm mã DQG, tên thuốc, số ĐK...'
                }
                value={input}
                onChange={(e) => {
                  setInput(e.target.value)
                  setPage(1)
                }}
                className='h-8 w-full shrink-0 sm:w-56 lg:w-64'
              />
            )}
          </div>

          {showConflicts ? (
            <RunConflictsSection
              run={run}
              latestDrugRunId={latestDrugRunId}
              onOpenRun={onOpenRun}
              onRefetchRun={onRefetchRun}
            />
          ) : waitingStart ? (
            <Alert>
              <AlertDescription>
                Đợt đồng bộ đang chờ xử lý. Danh sách thuốc sẽ hiện ngay khi tải
                trang đầu tiên.
              </AlertDescription>
            </Alert>
          ) : untrackedSelected ? (
            <Alert>
              <AlertDescription>
                Đợt này không lưu danh sách chi tiết đơn vị{' '}
                {mapping === 'LINKED' ? 'tự ghép' : 'tự tạo'}.
              </AlertDescription>
            </Alert>
          ) : (
            <>
              {error ? (
                <Alert variant='destructive'>
                  <AlertDescription>
                    {getApiError(error)?.message ??
                      'Không tải được danh sách chi tiết'}
                  </AlertDescription>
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
                          <TableCell
                            colSpan={isUnits ? 5 : 7}
                            className='h-20 text-center text-muted-foreground'
                          >
                            Chưa có dòng nào khớp bộ lọc.
                          </TableCell>
                        </TableRow>
                      ) : isUnits ? (
                        rows.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className='font-mono text-xs'>
                              {row.code}
                            </TableCell>
                            <TableCell className='font-medium break-words whitespace-normal'>
                              {row.unit?.name ?? row.code}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={ACTION_CLASS[row.action]}
                              >
                                {DRUG_SYNC_ITEM_ACTION_LABELS[row.action]}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {!row.unit ||
                              row.unit.mappedUnits.length === 0 ? (
                                <span className='text-muted-foreground'>
                                  Chưa ghép
                                </span>
                              ) : (
                                row.unit.mappedUnits
                                  .map((m) => m.name)
                                  .join(', ')
                              )}
                            </TableCell>
                            <TableCell>
                              {row.unit?.isActive ? (
                                <Badge
                                  variant='outline'
                                  className='border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                >
                                  Hiệu lực
                                </Badge>
                              ) : (
                                <Badge
                                  variant='outline'
                                  className='text-muted-foreground'
                                >
                                  Ngừng
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        rows.map((row) => (
                          <TableRow
                            key={row.id}
                            className='cursor-pointer'
                            role='button'
                            tabIndex={0}
                            aria-label={`Xem chi tiết ${row.drug?.name ?? row.code}`}
                            onClick={() => {
                              if (window.getSelection()?.toString()) return
                              setDetailId(row.id)
                            }}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setDetailId(row.id)
                              }
                            }}
                          >
                            <TableCell className='font-mono text-xs whitespace-nowrap'>
                              {row.code}
                            </TableCell>
                            <TableCell className='max-w-64 min-w-40 font-medium break-words whitespace-normal'>
                              {row.drug?.name ?? '-'}
                            </TableCell>
                            <TableCell className='whitespace-nowrap'>
                              {row.drug?.registrationNumber ?? '-'}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={ACTION_CLASS[row.action]}
                              >
                                {DRUG_SYNC_ITEM_ACTION_LABELS[row.action]}
                              </Badge>
                            </TableCell>
                            <TableCell className='w-56 max-w-56 text-xs text-muted-foreground'>
                              <div className='max-w-56 min-w-0'>
                                <ChangedFieldsCell row={row} />
                              </div>
                            </TableCell>
                            <TableCell className='text-end tabular-nums'>
                              {row.conflictCount > 0 ? (
                                <Badge
                                  variant='outline'
                                  className='border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                >
                                  {row.conflictCount}
                                </Badge>
                              ) : (
                                '0'
                              )}
                            </TableCell>
                            <TableCell>
                              {row.drug?.status === 'ACTIVE' ? (
                                <Badge
                                  variant='outline'
                                  className='border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                >
                                  Hiệu lực
                                </Badge>
                              ) : (
                                <Badge
                                  variant='outline'
                                  className='text-muted-foreground'
                                >
                                  Ngừng
                                </Badge>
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
                  <span className='text-muted-foreground tabular-nums'>
                    {formatSyncNum(data.total)} dòng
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
        </>
      )}
      <RunItemDetailDialog
        item={rows.find((r) => r.id === detailId) ?? null}
        onClose={() => setDetailId(null)}
      />
    </section>
  )
}

const MAX_SHOWN_FIELDS = 3

/** Cột thay đổi xếp dọc mỗi cột một dòng, tối đa 3 mục rồi "+N cột khác" (xem đủ ở khung chi tiết). */
function ChangedFieldsCell({ row }: { row: DrugSyncRunItem }) {
  if (row.action !== 'UPDATED' && row.action !== 'PROMOTED') return <>-</>
  const fields = changedFieldList(row)
  if (fields.length === 0) return <>-</>
  const extra = fields.length - MAX_SHOWN_FIELDS
  return (
    <ul className='space-y-0.5'>
      {fields.slice(0, MAX_SHOWN_FIELDS).map((f) => (
        <li key={f.key} className='truncate' title={f.label}>
          {f.label}
        </li>
      ))}
      {extra > 0 && <li className='text-foreground/70'>+{extra} cột khác</li>}
    </ul>
  )
}
