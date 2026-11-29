import type { ColumnDef } from '@tanstack/react-table'
import { Star } from 'lucide-react'
import { withoutCostColumns } from '@/lib/cost-columns'
import type { PurchaseReturnSummary } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { PurchaseReturnStatusBadge } from './purchase-return-status-badge'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const dash =<span className='text-muted-foreground'>—</span>

type SortKey = 'code' | 'returnedAt'

/** Cột tùy chọn của KiotViet — ẩn mặc định, bật ở "Ẩn hiện cột". */
export const PURCHASE_RETURNS_DEFAULT_HIDDEN = {
  goodsReceiptCode: false, createdAt: false, branchName: false, returnerName: false, createdByName: false,
  note: false, totalQty: false, itemCount: false, refundExpense: false,
}

/** Cột có ô ở dòng tổng (khoá = field trong page.summary). */
export const SUMMARY_KEYS = ['totalQty', 'goodsAmount', 'discount', 'refundExpense', 'totalAmount', 'supplierPaid'] as const

type Opts = {
  sort: string
  onSort: (key: SortKey) => void
  showPaid: boolean
  onToggleFavourite: (id: string) => void
  /** Không có quyền xem giá nhập: BE trả tiền phiếu = null (K8) → bỏ hết cột tiền. */
  seeCost?: boolean
}

const MONEY_COLUMN_IDS = ['goodsAmount', 'discount', 'refundExpense', 'totalAmount', 'supplierPaid']

const text = (key: 'goodsReceiptCode' | 'branchName' | 'returnerName' | 'createdByName', label: string): ColumnDef<PurchaseReturnSummary> => ({
  accessorKey: key, header: label, meta: { label }, cell: ({ row }) => row.original[key] || dash,
})
const num = (key: (typeof SUMMARY_KEYS)[number] | 'itemCount', label: string): ColumnDef<PurchaseReturnSummary> => ({
  accessorKey: key, header: label, meta: { label, className: 'text-end' },
  cell: ({ row }) => <span className='tabular-nums'>{money(row.original[key])}</span>,
})

/** Cột như KiotViet: ☐ ☆ Mã trả hàng nhập · Thời gian · NCC · Tổng tiền hàng · Giảm giá · NCC cần trả · NCC đã trả · Trạng thái (+ tùy chọn). */
export function buildPurchaseReturnsColumns({ sort, onSort, showPaid, onToggleFavourite, seeCost = true }: Opts): ColumnDef<PurchaseReturnSummary>[] {
  const cols: ColumnDef<PurchaseReturnSummary>[] = [
    {
      id: 'select', enableHiding: false, meta: { className: 'w-9 pe-0' },
      header: ({ table }) => (
        <Checkbox aria-label='Chọn tất cả phiếu trên trang'
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)} />
      ),
      cell: ({ row }) => (
        <Checkbox aria-label={`Chọn phiếu ${row.original.code}`} checked={row.getIsSelected()}
          onClick={(e) => e.stopPropagation()} onCheckedChange={(v) => row.toggleSelected(v === true)} />
      ),
    },
    ...([{
      id: 'favourite', enableHiding: false, meta: { className: 'w-9 px-0' },
      header: () => <Star className='text-muted-foreground size-4' aria-label='Đánh dấu' />,
      cell: ({ row }) => (
        <button type='button' aria-label={row.original.isFavourite ? 'Bỏ đánh dấu' : 'Đánh dấu'}
          onClick={(e) => { e.stopPropagation(); onToggleFavourite(row.original.id) }}>
          <Star className={cn('size-4', row.original.isFavourite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50 hover:text-amber-400')} />
        </button>
      ),
    } as ColumnDef<PurchaseReturnSummary>]),
    {
      accessorKey: 'code', enableHiding: false, meta: { label: 'Mã trả hàng nhập' },
      header: () => <DocSortHeader title='Mã trả hàng nhập' field='code' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    text('goodsReceiptCode', 'Mã nhập hàng'),
    {
      accessorKey: 'returnedAt', meta: { label: 'Thời gian' },
      header: () => <DocSortHeader title='Thời gian' field='returnedAt' sort={sort} onSort={onSort} />,
      cell: ({ row }) => formatDocDateTime(row.original.returnedAt),
    },
    {
      accessorKey: 'createdAt', header: 'Thời gian tạo', meta: { label: 'Thời gian tạo' },
      cell: ({ row }) => formatDocDateTime(row.original.createdAt),
    },
    { accessorKey: 'supplierName', header: 'Nhà cung cấp', meta: { label: 'Nhà cung cấp', className: 'min-w-40' } },
    text('branchName', 'Chi nhánh'),
    text('returnerName', 'Người trả'),
    text('createdByName', 'Người tạo'),
    {
      accessorKey: 'note', header: 'Ghi chú', meta: { label: 'Ghi chú', className: 'min-w-36' },
      cell: ({ row }) => row.original.note ? <span className='block max-w-60 truncate' title={row.original.note}>{row.original.note}</span> : dash,
    },
    num('totalQty', 'Tổng số lượng'),
    num('itemCount', 'Số lượng mặt hàng'),
    num('goodsAmount', 'Tổng tiền hàng'),
    num('discount', 'Giảm giá'),
    num('refundExpense', 'Chi phí nhập hoàn lại'),
    { ...num('totalAmount', 'NCC cần trả'), enableHiding: false },
    ...(showPaid ? [num('supplierPaid', 'NCC đã trả')] : []),
    {
      accessorKey: 'status', header: 'Trạng thái', enableHiding: false, meta: { label: 'Trạng thái' },
      cell: ({ row }) => (
        <span className='inline-flex flex-wrap items-center gap-1.5'>
          <PurchaseReturnStatusBadge status={row.original.status} />
          <DqgLockedBadge doc={row.original} />
        </span>
      ),
    },
  ]
  return withoutCostColumns(cols, seeCost, MONEY_COLUMN_IDS)
}
