import type { ColumnDef } from '@tanstack/react-table'
import { CUSTOMER_GENDER_LABELS, CUSTOMER_TYPE_LABELS, type CustomerListItem, type CustomerSort } from '@/api/contract'
import { money } from '@/lib/format-money'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { birthdayText, dateOnly, fullAddress } from '../lib/customer-display'

const dash = <span className='text-muted-foreground'>—</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột" (danh sách cột KiotViet). */
export const CUSTOMERS_DEFAULT_HIDDEN = {
  groupName: false, type: false, gender: false, birthday: false, email: false, address: false,
  province: false, createdByName: false, createdAt: false, lastTransactionAt: false, note: false, isActive: false,
  branchName: false,
}

/**
 * showDebt: có quyền customer-debt:read — không có thì bỏ hẳn cột nợ.
 * showBranch: bật "Quản lý KH theo chi nhánh" — có thêm cột Chi nhánh (ẩn mặc định).
 */
type Opts = { sort: string; onSort: (key: CustomerSort) => void; showDebt: boolean; showBranch: boolean }
type Row = CustomerListItem

/** Cột chữ thường: hiện '—' khi rỗng. */
const text = (id: string, label: string, value: (r: Row) => string): ColumnDef<Row> => ({
  id,
  accessorFn: value,
  header: label,
  meta: { label },
  cell: ({ row }) => value(row.original) || dash,
})

/** Cột tiền căn phải, có thể sắp xếp. */
const moneyColumn = (
  key: 'currentDebt' | 'totalSales' | 'totalSalesNet',
  label: string,
  { sort, onSort }: Opts
): ColumnDef<Row> => ({
  accessorKey: key,
  enableHiding: false,
  meta: { label, className: 'text-end' },
  header: () =>
    key === 'totalSalesNet' ? label : <DocSortHeader title={label} field={key} sort={sort} onSort={onSort} />,
  cell: ({ row }) => <span className='tabular-nums'>{money(row.original[key])}</span>,
})

/** Cột như KiotViet: Mã KH · Tên KH · Điện thoại · Nợ hiện tại · Tổng bán · Tổng bán trừ trả hàng (+ cột bật thêm). */
export function buildCustomersColumns(opts: Opts): ColumnDef<Row>[] {
  const { sort, onSort, showDebt, showBranch } = opts
  return [
    {
      // Chọn nhiều để thao tác hàng loạt (KiotViet). Bấm ô không mở/đóng chi tiết dòng.
      id: 'select',
      enableHiding: false,
      meta: { className: 'w-9 pe-0' },
      header: ({ table }) => (
        <Checkbox
          aria-label='Chọn tất cả khách hàng trên trang'
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(v === true)}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn ${row.original.code}`}
          checked={row.getIsSelected()}
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(v) => row.toggleSelected(v === true)}
        />
      ),
    },
    {
      accessorKey: 'code',
      enableHiding: false,
      meta: { label: 'Mã khách hàng' },
      header: () => <DocSortHeader title='Mã khách hàng' field='code' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'name',
      enableHiding: false,
      meta: { label: 'Tên khách hàng', className: 'min-w-48' },
      header: () => <DocSortHeader title='Tên khách hàng' field='name' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
    },
    text('phone', 'Điện thoại', (r) => r.phone),
    text('groupName', 'Nhóm khách hàng', (r) => r.groupName ?? ''),
    text('type', 'Loại khách hàng', (r) => CUSTOMER_TYPE_LABELS[r.type]),
    text('gender', 'Giới tính', (r) => (r.gender ? CUSTOMER_GENDER_LABELS[r.gender] : '')),
    text('birthday', 'Ngày sinh', (r) => birthdayText(r.birthday)),
    text('email', 'Email', (r) => r.email),
    text('address', 'Địa chỉ', fullAddress),
    text('province', 'Khu vực', (r) => r.province),
    ...(showBranch ? [text('branchName', 'Chi nhánh', (r) => r.branchName)] : []),
    text('createdByName', 'Người tạo', (r) => r.createdByName),
    text('createdAt', 'Ngày tạo', (r) => dateOnly(r.createdAt)),
    text('lastTransactionAt', 'Ngày giao dịch cuối', (r) =>
      r.lastTransactionAt ? formatDocDateTime(r.lastTransactionAt) : ''
    ),
    text('note', 'Ghi chú', (r) => r.note),
    ...(showDebt ? [moneyColumn('currentDebt', 'Nợ hiện tại', opts)] : []),
    moneyColumn('totalSales', 'Tổng bán', opts),
    moneyColumn('totalSalesNet', 'Tổng bán trừ trả hàng', opts),
    {
      accessorKey: 'isActive',
      header: 'Trạng thái',
      meta: { label: 'Trạng thái' },
      cell: ({ row }) =>
        row.original.isActive ? (
          <Badge variant='outline'>Đang hoạt động</Badge>
        ) : (
          <Badge variant='secondary' className='text-muted-foreground'>Ngừng hoạt động</Badge>
        ),
    },
  ]
}
