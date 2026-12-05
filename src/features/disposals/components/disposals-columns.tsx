import type { ColumnDef } from '@tanstack/react-table'
import { Star } from 'lucide-react'
import type { DisposalSort, DisposalSummary } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DisposalStatusBadge } from './disposal-status-badge'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const dash = <span className='text-muted-foreground'>-</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột". */
export const DISPOSALS_DEFAULT_HIDDEN = { createdByName: false, issuerName: false, totalQty: false }

type Opts = { sort: string; onSort: (key: DisposalSort) => void; onToggleFavourite: (id: string) => void }

const text = (key: 'createdByName' | 'issuerName', label: string): ColumnDef<DisposalSummary> => ({
  accessorKey: key,
  header: label,
  meta: { label },
  cell: ({ row }) => row.original[key] || dash,
})

/** Cột như KiotViet: ☐ ★ Mã xuất huỷ · Tổng giá trị huỷ · Thời gian · Chi nhánh · Ghi chú · Trạng thái. */
export function buildDisposalsColumns({ sort, onSort, onToggleFavourite }: Opts): ColumnDef<DisposalSummary>[] {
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
      cell: ({ row }) => (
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
      enableHiding: false,
      meta: { label: 'Mã xuất huỷ' },
      header: () => <DocSortHeader title='Mã xuất huỷ' field='code' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'totalQty',
      header: 'Tổng SL',
      meta: { label: 'Tổng SL', className: 'text-end' },
      cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalQty)}</span>,
    },
    {
      accessorKey: 'totalValue',
      header: 'Tổng giá trị huỷ',
      meta: { label: 'Tổng giá trị huỷ', className: 'text-end' },
      cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalValue)}</span>,
    },
    {
      accessorKey: 'disposedAt',
      meta: { label: 'Thời gian' },
      header: () => <DocSortHeader title='Thời gian' field='disposedAt' sort={sort} onSort={onSort} />,
      cell: ({ row }) => formatDocDateTime(row.original.disposedAt),
    },
    text('createdByName', 'Người tạo'),
    text('issuerName', 'Người xuất huỷ'),
    { accessorKey: 'branchName', header: 'Chi nhánh', meta: { label: 'Chi nhánh' } },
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
      enableHiding: false,
      meta: { label: 'Trạng thái' },
      cell: ({ row }) => (
        <span className='inline-flex flex-wrap items-center gap-1.5'>
          <DisposalStatusBadge status={row.original.status} />
          <DqgLockedBadge doc={row.original} />
        </span>
      ),
    },
  ]
}
