import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Search as SearchIcon } from 'lucide-react'
import {
  ITEM_LEVELS, LEVEL_LABELS, PAIR_LEVELS, useInteractionCatalog,
  type CatalogKind, type CatalogNote, type CatalogTab, type DiseaseRow, type DrugRow, type FoodRow, type PairRow,
} from '@/api/hooks/use-interaction-catalog'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClampText } from './clamp-text'
import { NoteCell } from './note-cell'

const ALL = '__all__'
const PAGE_SIZE = 20

const LEVEL_CLASS: Record<string, string> = {
  Major: 'border-destructive/30 bg-destructive/10 text-destructive',
  Moderate: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  Minor: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  Unknown: 'text-muted-foreground',
}

const LevelBadge = ({ level }: { level: string }) => (
  <Badge variant='outline' className={cn('whitespace-nowrap', LEVEL_CLASS[level])}>{LEVEL_LABELS[level] ?? level}</Badge>
)

interface NoteProps { noteKey: string; note: CatalogNote | null }
type Row = { noteKey: string; note: CatalogNote | null }

interface Column<R> {
  head: string
  className?: string
  cell: (r: R) => ReactNode
}

interface TabConfig<R extends Row> {
  kind: CatalogKind
  searchPlaceholder: string
  levels?: readonly string[]
  /** Tên dòng cho tiêu đề hộp thoại ghi chú. */
  label: (r: R) => string
  columns: Column<R>[]
}

const CONFIG: { drugs: TabConfig<DrugRow>; pairs: TabConfig<PairRow>; foods: TabConfig<FoodRow>; diseases: TabConfig<DiseaseRow> } = {
  drugs: {
    kind: 'DRUG',
    searchPlaceholder: 'Tìm theo tên hoạt chất hoặc mã DDInter…',
    label: (r) => r.name,
    columns: [
      { head: 'Mã DDInter', cell: (r) => <span className='font-mono text-xs'>{r.ddinterId}</span> },
      { head: 'Hoạt chất', cell: (r) => <span className='font-medium'>{r.name}</span> },
    ],
  },
  pairs: {
    kind: 'PAIR',
    searchPlaceholder: 'Tìm theo tên một trong hai hoạt chất…',
    levels: PAIR_LEVELS,
    label: (r) => `${r.drugA} + ${r.drugB}`,
    columns: [
      { head: 'Hoạt chất A', cell: (r) => <span className='font-medium'>{r.drugA}</span> },
      { head: 'Hoạt chất B', cell: (r) => <span className='font-medium'>{r.drugB}</span> },
      { head: 'Mức độ', cell: (r) => <LevelBadge level={r.level} /> },
      { head: 'Tương tác', className: 'min-w-64', cell: (r) => <ClampText text={r.interaction} /> },
      { head: 'Xử trí', className: 'min-w-64', cell: (r) => <ClampText text={r.management} /> },
    ],
  },
  foods: {
    kind: 'FOOD',
    searchPlaceholder: 'Tìm theo hoạt chất hoặc thức ăn…',
    levels: ITEM_LEVELS,
    label: (r) => `${r.drugName} + ${r.foodName}`,
    columns: [
      { head: 'Hoạt chất', cell: (r) => <span className='font-medium'>{r.drugName}</span> },
      { head: 'Thức ăn', cell: (r) => r.foodName },
      { head: 'Mức độ', cell: (r) => <LevelBadge level={r.severity} /> },
      { head: 'Mô tả', className: 'min-w-64', cell: (r) => <ClampText text={r.description} /> },
      { head: 'Xử trí', className: 'min-w-64', cell: (r) => <ClampText text={r.management} /> },
      { head: 'Cơ chế', className: 'min-w-56', cell: (r) => <ClampText text={r.mechanism} /> },
    ],
  },
  diseases: {
    kind: 'DISEASE',
    searchPlaceholder: 'Tìm theo hoạt chất hoặc bệnh…',
    levels: ITEM_LEVELS,
    label: (r) => `${r.drugName} + ${r.diseaseName}`,
    columns: [
      { head: 'Hoạt chất', cell: (r) => <span className='font-medium'>{r.drugName}</span> },
      { head: 'Bệnh', cell: (r) => r.diseaseName },
      { head: 'Mức độ', cell: (r) => <LevelBadge level={r.severity} /> },
      { head: 'Mô tả', className: 'min-w-72', cell: (r) => <ClampText text={r.description} /> },
    ],
  },
}

/**
 * Một tab của danh mục: tìm (chờ 300ms sau khi ngừng gõ), lọc mức độ, phân trang phía BE. Chỉ tab đang mở mới gọi API
 * (cha chỉ render tab hiện tại). Cột cuối là ghi chú — cột duy nhất sửa được.
 */
export function CatalogTable({ tab, canEdit }: { tab: CatalogTab; canEdit: boolean }) {
  // Mỗi tab có kiểu hàng riêng; ép về hình chung vì bảng chỉ cần đọc cột qua cấu hình của chính tab đó.
  const cfg = CONFIG[tab] as unknown as TabConfig<Row & Record<string, never>>
  const [input, setInput] = useState('')
  const [level, setLevel] = useState<string | undefined>()
  const search = useDebouncedValue(input.trim(), 300)
  // Trang gắn với bộ lọc lúc chọn: đổi từ khoá/mức độ thì tự về trang 1 mà không cần effect.
  const filterKey = `${search}\u0000${level ?? ''}`
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 })
  const page = pageState.key === filterKey ? pageState.page : 1
  const setPage = (p: number) => setPageState({ key: filterKey, page: p })

  const { data, isLoading, isFetching, isPlaceholderData, error } = useInteractionCatalog(tab, { page, limit: PAGE_SIZE, search, level })
  const rows = (data?.hits ?? []) as unknown as (Row & Record<string, never>)[]
  const totalPages = data?.totalPages ?? 0
  // Chống nhảy trang trống khi đổi bộ lọc: dữ liệu giữ lại nên `data.page` là trang đang hiển thị.
  const shownPage = data?.page ?? page

  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <div className='relative w-full max-w-sm'>
          <SearchIcon className='text-muted-foreground absolute start-2.5 top-2 size-4' />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={cfg.searchPlaceholder}
            aria-label='Tìm kiếm'
            className='h-8 ps-8'
          />
        </div>
        {cfg.levels && (
          <Select value={level ?? ALL} onValueChange={(v) => setLevel(v === ALL ? undefined : v)}>
            <SelectTrigger size='sm' className='h-8 w-44' aria-label='Mức độ'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Mọi mức độ</SelectItem>
              {cfg.levels.map((l) => (
                <SelectItem key={l} value={l}>{LEVEL_LABELS[l] ?? l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
        {data && <span className='text-muted-foreground ms-auto text-sm'>{data.total.toLocaleString('vi-VN')} dòng</span>}
      </div>

      {error ? (
        <Alert variant='destructive'>
          <AlertTitle>Không tải được danh mục</AlertTitle>
          <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
        </Alert>
      ) : (
        <div className='overflow-x-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                {cfg.columns.map((c) => (
                  <TableHead key={c.head} className={c.className}>{c.head}</TableHead>
                ))}
                <TableHead className='min-w-56'>Ghi chú</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={cfg.columns.length + 1}><Skeleton className='h-6 w-full' /></TableCell>
                  </TableRow>
                ))
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={cfg.columns.length + 1} className='text-muted-foreground h-24 text-center'>
                    Không có dòng nào khớp.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.noteKey} className='align-top'>
                    {cfg.columns.map((c) => (
                      <TableCell key={c.head} className={c.className}>{c.cell(r)}</TableCell>
                    ))}
                    <TableCell>
                      <NoteCell kind={cfg.kind} noteKey={r.noteKey} note={r.note} canEdit={canEdit} label={cfg.label(r)} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className='flex items-center justify-end gap-2'>
          <span className='text-muted-foreground text-sm'>Trang {shownPage}/{totalPages}</span>
          <Button variant='outline' size='icon' className='size-8' aria-label='Trang trước' disabled={isPlaceholderData || shownPage <= 1} onClick={() => setPage(shownPage - 1)}>
            <ChevronLeft className='size-4' />
          </Button>
          <Button variant='outline' size='icon' className='size-8' aria-label='Trang sau' disabled={isPlaceholderData || shownPage >= totalPages} onClick={() => setPage(shownPage + 1)}>
            <ChevronRight className='size-4' />
          </Button>
        </div>
      )}
    </div>
  )
}

export type { NoteProps }
