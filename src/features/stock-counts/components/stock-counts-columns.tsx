import type { ReactNode } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Star } from 'lucide-react'
import type { StockCountSort, StockCountSummary } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { StockCountStatusBadge } from './stock-count-status-badge'
import { diffClass, formatDiff } from './stock-count-stats'

/** Giữ tên cũ cho các file Kiểm kho đang import. */
export const formatCountDateTime = formatDocDateTime

const num = (n: number) => Math.round(n).toLocaleString('vi-VN')
/** Số 0 mờ đi để số khác 0 (phiếu có lệch) nổi lên khi quét mắt cả bảng. */
const qty = (n: number) => <span className={cn('tabular-nums', n === 0 && 'text-muted-foreground/60')}>{num(n)}</span>
const dash = <span className='text-muted-foreground'>—</span>

/** Cột ẩn mặc định — đúng danh sách ẩn/hiện của KiotViet. */
export const STOCK_COUNTS_DEFAULT_HIDDEN = {
  createdByName: false,
  completedByName: false,
  totalDiffValue: false,
  diffUpValue: false,
  diffDownValue: false,
}

type Opts = {
  /** Giá trị `sort` trên URL ('code', '-countDate'…). */
  sort: string
  onSort: (key: StockCountSort) => void
  onToggleFavourite: (id: string) => void
}

const numberCol = (key: keyof StockCountSummary & string, label: string, render?: (r: StockCountSummary) => ReactNode): ColumnDef<StockCountSummary> => ({
  accessorKey: key,
  header: label,
  meta: { label, className: 'text-end' },
  cell: ({ row }) => (render ? render(row.original) : qty(row.original[key] as number)),
})

/** Cột danh sách phiếu kiểm kho theo KiotViet. Số căn phải; phiếu tạm chưa đếm vẫn hiện 0. */
export function buildStockCountsColumns({ sort, onSort, onToggleFavourite }: Opts): ColumnDef<StockCountSummary>[] {
  // Chế độ BE: danh sách luôn mới nhất trước → header không sort; sao khoá.
  const be = isRealDomain('stock-count')
  return [
    {
      id: 'select',
      enableHiding: false,
      meta: { className: 'w-9 pe-0' },
      header: ({ table }) => (
        <Checkbox
          aria-label='Chọn tất cả phiếu trên trang'
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn phiếu ${row.original.code}`}
          checked={row.getIsSelected()}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(v) => row.toggleSelected(v === true)}
        />
      ),
    },
    {
      id: 'favourite',
      enableHiding: false,
      meta: { className: 'w-9 px-0' },
      header: () => <Star className='text-muted-foreground size-4' aria-label='Đánh dấu' />,
      cell: ({ row }) => be ? (
        // BE chưa có đánh dấu sao: sao xám, khoá.
        <Star className='text-muted-foreground/30 size-4' aria-label='Đánh dấu (BE chưa hỗ trợ)'>
          <title>BE chưa hỗ trợ</title>
        </Star>
      ) : (
        <button
          type='button'
          aria-label={row.original.isFavourite ? 'Bỏ đánh dấu' : 'Đánh dấu'}
          onClick={(e) => { e.stopPropagation(); onToggleFavourite(row.original.id) }}
        >
          <Star className={cn('size-4', row.original.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50 hover:text-amber-400')} />
        </button>
      ),
    },
    {
      accessorKey: 'code',
      header: () => be ? 'Mã kiểm kho' : <DocSortHeader title='Mã kiểm kho' field='code' sort={sort} onSort={onSort} />,
      meta: { label: 'Mã kiểm kho' },
      enableHiding: false,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'countDate',
      header: () => be ? 'Ngày lập phiếu' : <DocSortHeader title='Thời gian' field='countDate' sort={sort} onSort={onSort} />,
      meta: { label: be ? 'Ngày lập phiếu' : 'Thời gian' },
      cell: ({ row }) => formatCountDateTime(row.original.countDate),
    },
    { accessorKey: 'createdByName', header: 'Người tạo', meta: { label: 'Người tạo' } },
    {
      accessorKey: 'completedByName',
      header: 'Người cân bằng',
      meta: { label: 'Người cân bằng' },
      cell: ({ row }) => row.original.completedByName ?? dash,
    },
    numberCol('totalCounted', 'Tổng thực tế'),
    numberCol('totalDiff', 'Tổng chênh lệch', (r) => <span className={diffClass(r.totalDiff)}>{formatDiff(r.totalDiff)}</span>),
    numberCol('totalDiffValue', 'Tổng giá trị lệch', (r) => <span className={cn('tabular-nums', diffClass(r.totalDiffValue))}>{num(r.totalDiffValue)}</span>),
    numberCol('diffUp', 'SL lệch tăng'),
    numberCol('diffUpValue', 'Tổng giá trị tăng'),
    numberCol('diffDown', 'SL lệch giảm'),
    numberCol('diffDownValue', 'Tổng giá trị giảm'),
    {
      accessorKey: 'completedAt',
      header: () => be ? 'Ngày cân bằng' : <DocSortHeader title='Ngày cân bằng' field='completedAt' sort={sort} onSort={onSort} />,
      meta: { label: 'Ngày cân bằng' },
      cell: ({ row }) => (row.original.completedAt ? formatCountDateTime(row.original.completedAt) : dash),
    },
    // KiotViet có cả "SL thực tế" (= tổng số lượng đếm được) bên cạnh "Tổng thực tế".
    {
      id: 'countedQty',
      accessorFn: (r) => r.totalCounted,
      header: 'SL thực tế',
      meta: { label: 'SL thực tế', className: 'text-end' },
      cell: ({ row }) => qty(row.original.totalCounted),
    },
    {
      accessorKey: 'note',
      header: 'Ghi chú',
      meta: { label: 'Ghi chú', className: 'min-w-36' },
      cell: ({ row }) =>
        row.original.note ? (
          <span className='block max-w-60 truncate' title={row.original.note}>{row.original.note}</span>
        ) : dash,
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      meta: { label: 'Trạng thái' },
      enableHiding: false,
      cell: ({ row }) => <StockCountStatusBadge status={row.original.status} />,
    },
  ]
}
