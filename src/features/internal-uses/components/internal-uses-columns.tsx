import type { ColumnDef } from '@tanstack/react-table'
import { Star } from 'lucide-react'
import type { InternalUseSort, InternalUseSummary } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { illustrativePick } from '@/lib/illustrative-values'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { InternalUseStatusBadge } from './internal-use-status-badge'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const dash = <span className='text-muted-foreground'>—</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột". */
export const INTERNAL_USES_DEFAULT_HIDDEN = { createdByName: false, issuerName: false, receiverName: false, totalQty: false }

type Opts = { sort: string; onSort: (key: InternalUseSort) => void; onToggleFavourite: (id: string) => void }

/** Tên minh hoạ cho cột BE không có (người xuất / nhận) và loại xuất. */
const FAKE_STAFF = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu', 'Phạm Quốc Dũng'] as const
const FAKE_TYPES = ['Dùng nội bộ', 'Hàng mẫu', 'Hao hụt', 'Khuyến mại'] as const

const text = (key: 'createdByName' | 'issuerName' | 'receiverName', label: string): ColumnDef<InternalUseSummary> => ({
  accessorKey: key,
  header: label,
  meta: { label },
  cell: ({ row }) =>
    // Chế độ BE: không có người xuất / người nhận (người tạo có từ chi tiết phiếu) → minh hoạ đỏ gạch ngang.
    isRealDomain('internal-use') && key !== 'createdByName'
      ? <BeMissing>{illustrativePick(`iu:${row.original.id}:${key}`, FAKE_STAFF)}</BeMissing>
      : (row.original[key] ?? dash),
})

/** Cột như KiotViet: ☐ ★ Mã · Loại xuất · Tổng giá trị · Thời gian · Chi nhánh · Ghi chú · Trạng thái. */
export function buildInternalUsesColumns({ sort, onSort, onToggleFavourite }: Opts): ColumnDef<InternalUseSummary>[] {
  const real = isRealDomain('internal-use')
  // BE luôn trả mới nhất trước, không sort theo cột (R16) → header thường.
  const sortHeader = (title: string, field: InternalUseSort) =>
    real ? title : <DocSortHeader title={title} field={field} sort={sort} onSort={onSort} />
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
          // BE chưa có sao: nút khoá, xám.
          disabled={real}
          title={real ? 'BE chưa hỗ trợ' : undefined}
          className={real ? 'cursor-not-allowed opacity-40' : undefined}
          onClick={(e) => { e.stopPropagation(); onToggleFavourite(row.original.id) }}
        >
          <Star className={cn('size-4', row.original.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50 hover:text-amber-400')} />
        </button>
      ),
    },
    {
      accessorKey: 'code',
      enableHiding: false,
      meta: { label: 'Mã xuất dùng nội bộ' },
      header: () => sortHeader('Mã xuất dùng nội bộ', 'code'),
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'typeName',
      header: 'Loại xuất',
      meta: { label: 'Loại xuất', className: 'min-w-40' },
      cell: ({ row }) =>
        real ? <BeMissing>{illustrativePick(`iu:${row.original.id}:type`, FAKE_TYPES)}</BeMissing> : (row.original.typeName ?? dash),
    },
    {
      accessorKey: 'totalQty',
      header: 'Tổng SL',
      meta: { label: 'Tổng SL', className: 'text-end' },
      cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalQty)}</span>,
    },
    {
      accessorKey: 'totalValue',
      header: 'Tổng giá trị',
      meta: { label: 'Tổng giá trị', className: 'text-end' },
      cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalValue)}</span>,
    },
    {
      accessorKey: 'usedAt',
      meta: { label: 'Thời gian' },
      header: () => sortHeader('Thời gian', 'usedAt'),
      cell: ({ row }) => formatDocDateTime(row.original.usedAt),
    },
    text('createdByName', 'Người tạo'),
    text('issuerName', 'Người xuất'),
    text('receiverName', 'Người nhận'),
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
      cell: ({ row }) => <InternalUseStatusBadge status={row.original.status} />,
    },
  ]
}
