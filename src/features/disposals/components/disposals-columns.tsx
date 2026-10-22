import type { ColumnDef } from '@tanstack/react-table'
import { Star } from 'lucide-react'
import type { DisposalSort, DisposalSummary } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { illustrativePick } from '@/lib/illustrative-values'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { DisposalStatusBadge } from './disposal-status-badge'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const dash = <span className='text-muted-foreground'>—</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột". */
export const DISPOSALS_DEFAULT_HIDDEN = { createdByName: false, issuerName: false, totalQty: false }

type Opts = { sort: string; onSort: (key: DisposalSort) => void; onToggleFavourite: (id: string) => void }

/** Tên nhân viên minh hoạ cho "Người xuất hủy" mà BE chưa có. */
const FAKE_STAFF = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu', 'Phạm Quốc Dũng'] as const
const real = () => isRealDomain('disposal')

const text = (key: 'createdByName' | 'issuerName', label: string): ColumnDef<DisposalSummary> => ({
  accessorKey: key,
  header: label,
  meta: { label },
  cell: ({ row }) =>
    // Chế độ BE: người xuất hủy không có (người tạo có thật từ createdByUser).
    key === 'issuerName' && real()
      ? <BeMissing>{illustrativePick(`dp:${row.original.id}:issuer`, FAKE_STAFF)}</BeMissing>
      : row.original[key] || dash,
})

/** Cột như KiotViet: ☐ ★ Mã xuất hủy · Tổng giá trị hủy · Thời gian · Chi nhánh · Ghi chú · Trạng thái. */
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
          // BE chưa có sao: khoá nút, sao xám.
          disabled={real()}
          title={real() ? 'BE chưa hỗ trợ' : undefined}
          className={real() ? 'cursor-not-allowed opacity-50' : undefined}
          onClick={(e) => { e.stopPropagation(); onToggleFavourite(row.original.id) }}
        >
          <Star className={cn('size-4', row.original.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50 hover:text-amber-400')} />
        </button>
      ),
    },
    {
      accessorKey: 'code',
      enableHiding: false,
      meta: { label: 'Mã xuất hủy' },
      // BE luôn trả mới nhất trước → header không sắp xếp.
      header: () => real() ? 'Mã xuất hủy' : <DocSortHeader title='Mã xuất hủy' field='code' sort={sort} onSort={onSort} />,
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
      header: 'Tổng giá trị hủy',
      meta: { label: 'Tổng giá trị hủy', className: 'text-end' },
      cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalValue)}</span>,
    },
    {
      accessorKey: 'disposedAt',
      meta: { label: 'Thời gian' },
      header: () => real() ? 'Ngày lập phiếu' : <DocSortHeader title='Thời gian' field='disposedAt' sort={sort} onSort={onSort} />,
      cell: ({ row }) => formatDocDateTime(row.original.disposedAt),
    },
    text('createdByName', 'Người tạo'),
    text('issuerName', 'Người xuất hủy'),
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
      cell: ({ row }) => <DisposalStatusBadge status={row.original.status} />,
    },
  ]
}
