import type { ColumnDef } from '@tanstack/react-table'
import type { GoodsReceiptSort, GoodsReceiptSummary } from '@/api/contract'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { isRealDomain } from '@/api/real-domains'
import { illustrativeInt, illustrativePick } from '@/lib/illustrative-values'
import { BeMissing } from '@/components/be-missing'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { GoodsReceiptStatusBadge } from './goods-receipt-status-badge'

export const money = (n: number) => Math.round(n).toLocaleString('vi-VN')
const dash = <span className='text-muted-foreground'>—</span>

/** Cột tùy chọn của KiotViet — ẩn mặc định, bật ở "Ẩn hiện cột". */
export const GOODS_RECEIPTS_DEFAULT_HIDDEN = {
  branchName: false, receiverName: false, createdByName: false, totalQty: false, goodsAmount: false,
  discount: false, paidAmount: false, invoiceNo: false, note: false,
  createdAt: false, updatedAt: false, itemCount: false,
  vatAmount: false, paymentStatus: false,
}

/** Tên nhân viên minh hoạ cho cột BE list không có (người tạo / người nhập). */
const FAKE_STAFF = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu', 'Phạm Quốc Dũng'] as const

export const PAYMENT_STATUS_LABELS = { UNPAID: 'Chưa thanh toán', PARTIAL: 'Thanh toán một phần', PAID: 'Đã thanh toán' } as const

/** Cột có ô ở dòng tổng (khoá = field trong page.summary). */
export const SUMMARY_KEYS = ['totalQty', 'goodsAmount', 'discount', 'totalAmount', 'paidAmount'] as const

type Opts = { sort: string; onSort: (key: GoodsReceiptSort) => void; showPaid: boolean }

const text = (key: 'branchName' | 'receiverName' | 'createdByName' | 'invoiceNo', label: string): ColumnDef<GoodsReceiptSummary> => ({
  accessorKey: key, header: label, meta: { label },
  cell: ({ row }) => {
    // Chế độ BE: list không trả người tạo / người nhập (R20) → giá trị minh hoạ đỏ gạch ngang.
    if (isRealDomain('goods-receipt') && (key === 'receiverName' || key === 'createdByName'))
      return <BeMissing>{illustrativePick(`gr:${row.original.id}:${key}`, FAKE_STAFF)}</BeMissing>
    return row.original[key] || dash
  },
})
const num = (key: (typeof SUMMARY_KEYS)[number] | 'itemCount', label: string): ColumnDef<GoodsReceiptSummary> => ({
  accessorKey: key, header: label, meta: { label, className: 'text-end' },
  cell: ({ row }) =>
    // Tổng SL: BE list không có (R20).
    key === 'totalQty' && isRealDomain('goods-receipt')
      ? <BeMissing className='tabular-nums'>{illustrativeInt(`gr:${row.original.id}:qty`, 10, 500)}</BeMissing>
      : <span className='tabular-nums'>{money(row.original[key])}</span>,
})

/** Cột như KiotViet: ☐ Mã nhập hàng · Thời gian · Mã NCC · Nhà cung cấp · Cần trả NCC · Trạng thái (+ tùy chọn). */
export function buildGoodsReceiptsColumns({ sort, onSort, showPaid }: Opts): ColumnDef<GoodsReceiptSummary>[] {
  return [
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
    {
      accessorKey: 'code', enableHiding: false, meta: { label: 'Mã nhập hàng' },
      header: () => <DocSortHeader title='Mã nhập hàng' field='code' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'receiptDate', meta: { label: 'Thời gian' },
      header: () => <DocSortHeader title='Thời gian' field='receiptDate' sort={sort} onSort={onSort} />,
      cell: ({ row }) => formatDocDateTime(row.original.receiptDate),
    },
    { accessorKey: 'supplierCode', header: 'Mã NCC', meta: { label: 'Mã NCC' }, cell: ({ row }) => row.original.supplierCode || dash },
    { accessorKey: 'supplierName', header: 'Nhà cung cấp', meta: { label: 'Nhà cung cấp', className: 'min-w-40' } },
    text('branchName', 'Chi nhánh'),
    text('receiverName', 'Người nhập'),
    text('createdByName', 'Người tạo'),
    num('totalQty', 'Tổng SL'),
    num('goodsAmount', 'Tổng tiền hàng'),
    num('discount', 'Giảm giá'),
    { ...num('totalAmount', 'Cần trả NCC'), enableHiding: false },
    ...(showPaid ? [num('paidAmount', 'Tiền đã trả NCC')] : []),
    text('invoiceNo', 'Số HĐ đầu vào'),
    // Cột chỉ có ở BE (ẩn mặc định).
    ...(isRealDomain('goods-receipt') ? [
      {
        accessorKey: 'vatAmount', header: 'VAT', meta: { label: 'VAT', className: 'text-end' },
        cell: ({ row }) => <span className='tabular-nums'>{money(row.original.vatAmount ?? 0)}</span>,
      } satisfies ColumnDef<GoodsReceiptSummary>,
      {
        accessorKey: 'paymentStatus', header: 'Thanh toán', meta: { label: 'Thanh toán' },
        cell: ({ row }) => (row.original.paymentStatus ? PAYMENT_STATUS_LABELS[row.original.paymentStatus] : dash),
      } satisfies ColumnDef<GoodsReceiptSummary>,
    ] : []),
    {
      accessorKey: 'note', header: 'Ghi chú', meta: { label: 'Ghi chú', className: 'min-w-36' },
      cell: ({ row }) => row.original.note ? <span className='block max-w-60 truncate' title={row.original.note}>{row.original.note}</span> : dash,
    },
    {
      accessorKey: 'createdAt', header: 'Thời gian tạo', meta: { label: 'Thời gian tạo' },
      cell: ({ row }) => formatDocDateTime(row.original.createdAt),
    },
    {
      accessorKey: 'updatedAt', header: 'Ngày cập nhật', meta: { label: 'Ngày cập nhật' },
      cell: ({ row }) => formatDocDateTime(row.original.updatedAt),
    },
    num('itemCount', 'SL mặt hàng'),
    {
      accessorKey: 'status', header: 'Trạng thái', enableHiding: false, meta: { label: 'Trạng thái' },
      cell: ({ row }) => <GoodsReceiptStatusBadge status={row.original.status} />,
    },
  ]
}
