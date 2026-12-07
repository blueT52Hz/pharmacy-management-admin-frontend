import { useState } from 'react'
import { CheckCircle2, Download, Info } from 'lucide-react'
import type { LeafletTextImportResult, LeafletTextImportStatus } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { LeafletPagedRegion } from '../leaflet-paged-region'
import { usePagedList } from '@/hooks/use-paged-list'
import { buildUnimportedReportCsv, downloadBlob } from './leaflet-text-import-csv-files'
import { parseTextImportSource } from './leaflet-text-import-source'

type Tone = 'success' | 'muted' | 'warning' | 'danger'
type Group = 'created' | 'unchanged' | 'skipped' | 'error'

const TONE_BADGE: Record<Tone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  muted: 'border-border bg-muted text-muted-foreground',
  warning: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  danger: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
}

const TONE_TILE: Record<Tone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  muted: 'border-border bg-muted/50 text-foreground',
  warning: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  danger: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
}

const TONE_TILE_ACTIVE: Record<Tone, string> = {
  success: 'border-emerald-600 dark:border-emerald-400',
  muted: 'border-foreground',
  warning: 'border-amber-600 dark:border-amber-400',
  danger: 'border-red-600 dark:border-red-400',
}

const GROUP_STATUSES: Record<Group, LeafletTextImportStatus[]> = {
  created: ['CREATED'],
  unchanged: ['UNCHANGED'],
  skipped: ['NOT_FOUND', 'AMBIGUOUS', 'DUPLICATE_IN_FILE', 'SKIPPED'],
  error: ['INVALID', 'FAILED'],
}

const STATUS_TONE: Record<LeafletTextImportStatus, Tone> = {
  CREATED: 'success', UNCHANGED: 'muted', NOT_FOUND: 'warning', AMBIGUOUS: 'warning',
  DUPLICATE_IN_FILE: 'warning', SKIPPED: 'warning', INVALID: 'danger', FAILED: 'danger',
}

const statusLabel = (status: LeafletTextImportStatus, dryRun: boolean): string => {
  switch (status) {
    case 'CREATED': return dryRun ? 'Sẽ tạo' : 'Đã tạo'
    case 'UNCHANGED': return 'Không đổi'
    case 'NOT_FOUND': return 'Không tìm thấy thuốc'
    case 'AMBIGUOUS': return 'Khớp nhiều thuốc'
    case 'INVALID': return 'Dữ liệu sai'
    case 'DUPLICATE_IN_FILE': return 'Trùng trong file'
    case 'SKIPPED': return 'Bỏ qua'
    case 'FAILED': return 'Lỗi'
  }
}

type Filter = { group: Group | null; status: LeafletTextImportStatus | null }
const NO_FILTER: Filter = { group: null, status: null }
const PAGE_SIZE = 50
const HEAD = 'bg-muted sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--border)]'

/** Kết quả chạy thử hoặc nhập thật: banner, thẻ số liệu (bấm để lọc), lọc theo trạng thái, bảng chi tiết, tải báo cáo. */
export function LeafletTextImportResultView({ result }: { result: LeafletTextImportResult }) {
  const [filter, setFilter] = useState<Filter>(NO_FILTER)
  const counts: [LeafletTextImportStatus, number][] = [
    ['CREATED', result.created], ['UNCHANGED', result.unchanged], ['NOT_FOUND', result.notFound],
    ['AMBIGUOUS', result.ambiguous], ['INVALID', result.invalid], ['DUPLICATE_IN_FILE', result.duplicate],
    ['SKIPPED', result.skipped], ['FAILED', result.failed],
  ]
  const countOf = (status: LeafletTextImportStatus) => counts.find(([s]) => s === status)?.[1] ?? 0
  const sum = (group: Group) => GROUP_STATUSES[group].reduce((acc, s) => acc + countOf(s), 0)
  const tiles: { group: Group; label: string; tone: Tone }[] = [
    { group: 'created', label: result.dryRun ? 'Sẽ tạo' : 'Đã tạo', tone: 'success' },
    { group: 'unchanged', label: 'Không đổi', tone: 'muted' },
    { group: 'skipped', label: 'Bỏ qua', tone: 'warning' },
    { group: 'error', label: 'Lỗi', tone: 'danger' },
  ]
  const items = result.items.filter((item) =>
    filter.status ? item.status === filter.status : filter.group ? GROUP_STATUSES[filter.group].includes(item.status) : true,
  )
  const paged = usePagedList(items, PAGE_SIZE)
  const applyFilter = (next: Filter) => {
    setFilter(next)
    paged.setPage(1)
  }
  // Tên file CSV/ZIP hiện 1 lần ở dòng tóm tắt thay vì lặp ở từng dòng.
  const first = result.items.length > 0 ? parseTextImportSource(result.items[0].source) : null
  const fileName = first?.origin ?? null
  const unit = first?.kind === 'zip' ? 'file' : 'dòng'
  const hasUnimported = result.items.some((item) => item.status !== 'CREATED' && item.status !== 'UNCHANGED')

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-3'>
      <div className='shrink-0 space-y-3'>
      {result.dryRun ? (
        <div className='bg-muted/50 text-muted-foreground flex items-center gap-2 rounded-lg border px-3 py-2 text-sm'>
          <Info className='size-4 shrink-0 text-sky-500 dark:text-sky-400' aria-hidden />
          <span>
            Kiểm tra trước - chưa ghi gì.{result.created > 0 ? ` Bấm "Nhập ${result.created} dòng" để tạo phiên bản.` : ''}
          </span>
        </div>
      ) : (
        <div className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium', TONE_BADGE.success)}>
          <CheckCircle2 className='size-4 shrink-0' aria-hidden />
          <span>Đã nhập {result.created} phiên bản tờ HDSD</span>
        </div>
      )}

      <div className='grid grid-cols-2 gap-2 sm:grid-cols-4'>
        {tiles.map(({ group, label, tone }) => {
          const active = filter.group === group
          return (
            <button
              key={group}
              type='button'
              aria-pressed={active}
              onClick={() => applyFilter(active ? NO_FILTER : { group, status: null })}
              className={cn(
                'rounded-lg border-2 px-3 py-2 text-start transition-colors',
                TONE_TILE[tone],
                active ? TONE_TILE_ACTIVE[tone] : 'hover:brightness-95',
              )}
            >
              <div className='text-2xl leading-tight font-semibold tabular-nums'>{sum(group)}</div>
              <div className='text-xs'>{label}</div>
            </button>
          )
        })}
      </div>

      <div className='flex flex-wrap items-center gap-1.5'>
        <span className='text-muted-foreground text-xs'>
          {fileName ? `${fileName} - ${result.total} ${unit}.` : `Tổng ${result.total} ${unit}.`}
        </span>
        {counts.filter(([, n]) => n > 0).map(([status, n]) => (
          <Button
            key={status}
            type='button'
            size='sm'
            className='h-6 px-2 text-xs'
            variant={filter.status === status ? 'default' : 'outline'}
            onClick={() => applyFilter(filter.status === status ? NO_FILTER : { group: null, status })}
          >
            {statusLabel(status, result.dryRun)}: {n}
          </Button>
        ))}
        {hasUnimported && (
          <Button
            type='button'
            size='sm'
            variant='ghost'
            className='h-6 px-2 text-xs'
            onClick={() => downloadBlob(buildUnimportedReportCsv(result), 'hdsd-chua-nhap.csv')}
          >
            <Download className='size-4' /> Tải báo cáo các dòng chưa nhập
          </Button>
        )}
      </div>

      </div>

      <LeafletPagedRegion paged={paged} pageSize={PAGE_SIZE}>
        <Table containerClassName='overflow-visible'>
          <TableHeader>
            <TableRow>
              {['Dòng', 'File', 'Số đăng ký', 'Thuốc', 'Kết quả', 'Lý do'].map((h) => (
                <TableHead key={h} className={HEAD}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.pageItems.map((item, i) => {
              const src = parseTextImportSource(item.source)
              return (
              <TableRow key={`${paged.offset + i}-${item.source}`}>
                <TableCell className='w-16 text-center tabular-nums'>{src.line ?? <span className='text-muted-foreground'>-</span>}</TableCell>
                <TableCell className='max-w-56 truncate' title={item.source}>{src.file}</TableCell>
                <TableCell className='tabular-nums'>{item.registrationNumber}</TableCell>
                <TableCell className='max-w-64 whitespace-normal'>
                  <div className='truncate' title={item.name ?? undefined}>{item.name ?? '-'}</div>
                  {item.drugCode && <div className='text-muted-foreground text-xs'>{item.drugCode}</div>}
                </TableCell>
                <TableCell>
                  <Badge variant='outline' className={TONE_BADGE[STATUS_TONE[item.status]]}>
                    {statusLabel(item.status, result.dryRun)}
                  </Badge>
                </TableCell>
                <TableCell className='text-muted-foreground text-xs whitespace-normal'>
                  {item.message ?? '-'}
                </TableCell>
              </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </LeafletPagedRegion>
    </div>
  )
}
