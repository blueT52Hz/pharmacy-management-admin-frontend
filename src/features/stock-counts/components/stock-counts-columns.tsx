import type { ColumnDef } from '@tanstack/react-table'
import type { StockCountSummary } from '@/api/contract'
import { StockCountStatusBadge } from './stock-count-status-badge'
import { diffClass, formatDiff } from './stock-count-stats'

const pad = (n: number) => String(n).padStart(2, '0')

/** dd/MM/yyyy HH:mm theo giờ máy (như KiotViet). */
export const formatCountDateTime = (iso?: string) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const num = (n: number) => n.toLocaleString('vi-VN')
const dash = <span className='text-muted-foreground'>—</span>

/** Ghi chú, Người tạo ẩn mặc định — như KiotViet. */
export const STOCK_COUNTS_DEFAULT_HIDDEN = { note: false, createdByName: false }

/** Cột danh sách phiếu kiểm kho theo KiotViet. Số căn phải; phiếu tạm chưa đếm vẫn hiện 0. */
export const stockCountsColumns: ColumnDef<StockCountSummary>[] = [
  {
    accessorKey: 'code',
    header: 'Mã kiểm kho',
    meta: { label: 'Mã kiểm kho' },
    enableHiding: false,
    cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
  },
  {
    accessorKey: 'countDate',
    header: 'Thời gian',
    meta: { label: 'Thời gian' },
    cell: ({ row }) => formatCountDateTime(row.original.countDate),
  },
  {
    accessorKey: 'totalCounted',
    header: 'Tổng thực tế',
    meta: { label: 'Tổng thực tế', className: 'text-end' },
    cell: ({ row }) => num(row.original.totalCounted),
  },
  {
    accessorKey: 'totalDiff',
    header: 'Tổng chênh lệch',
    meta: { label: 'Tổng chênh lệch', className: 'text-end' },
    cell: ({ row }) => (
      <span className={diffClass(row.original.totalDiff)}>{formatDiff(row.original.totalDiff)}</span>
    ),
  },
  {
    accessorKey: 'diffUp',
    header: 'SL lệch tăng',
    meta: { label: 'SL lệch tăng', className: 'text-end' },
    cell: ({ row }) => num(row.original.diffUp),
  },
  {
    accessorKey: 'diffDown',
    header: 'SL lệch giảm',
    meta: { label: 'SL lệch giảm', className: 'text-end' },
    cell: ({ row }) => num(row.original.diffDown),
  },
  {
    accessorKey: 'completedAt',
    header: 'Ngày cân bằng',
    meta: { label: 'Ngày cân bằng' },
    cell: ({ row }) => (row.original.completedAt ? formatCountDateTime(row.original.completedAt) : dash),
  },
  {
    accessorKey: 'note',
    header: 'Ghi chú',
    meta: { label: 'Ghi chú' },
    cell: ({ row }) =>
      row.original.note ? <span className='block max-w-60 truncate'>{row.original.note}</span> : dash,
  },
  {
    accessorKey: 'createdByName',
    header: 'Người tạo',
    meta: { label: 'Người tạo' },
  },
  {
    accessorKey: 'status',
    header: 'Trạng thái',
    meta: { label: 'Trạng thái' },
    enableHiding: false,
    cell: ({ row }) => <StockCountStatusBadge status={row.original.status} />,
  },
]
