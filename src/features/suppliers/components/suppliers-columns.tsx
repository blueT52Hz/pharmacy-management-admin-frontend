import type { ColumnDef } from '@tanstack/react-table'
import type { SupplierListItem, SupplierSort } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { money } from '@/lib/format-money'

export { money }
const dash = <span className='text-muted-foreground'>—</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột". */
export const SUPPLIERS_DEFAULT_HIDDEN = {
  groupName: false, contactPerson: false, taxCode: false, address: false, isActive: false,
}

/** showDebt: có quyền supplier-debt:read — không có thì bỏ hẳn cột nợ. */
type Opts = {
  sort: string
  onSort: (key: SupplierSort) => void
  showDebt: boolean
  /** Không có quyền xem giá nhập: BE trả totalPurchase = null và bỏ qua sắp/lọc theo nó (K8) → ẩn cột. */
  showPurchase?: boolean
}
type TextKey = 'phone' | 'email' | 'groupName' | 'contactPerson' | 'taxCode' | 'address'

const text = (key: TextKey, label: string): ColumnDef<SupplierListItem> => ({
  accessorKey: key,
  header: label,
  meta: { label },
  cell: ({ row }) => row.original[key] || dash,
})

const debtColumn = (sort: string, onSort: Opts['onSort']): ColumnDef<SupplierListItem> => ({
  accessorKey: 'currentDebt',
  enableHiding: false,
  meta: { label: 'Nợ cần trả hiện tại', className: 'text-end' },
  header: () => <DocSortHeader title='Nợ cần trả hiện tại' field='currentDebt' sort={sort} onSort={onSort} />,
  cell: ({ row }) => <span className='tabular-nums'>{money(row.original.currentDebt)}</span>,
})

/** Cột như KiotViet: Mã NCC · Tên NCC · Điện thoại · Email · Nợ cần trả hiện tại · Tổng mua (+ cột bật thêm). */
export function buildSuppliersColumns({ sort, onSort, showDebt, showPurchase = true }: Opts): ColumnDef<SupplierListItem>[] {
  return [
    {
      // Chọn nhiều để thao tác hàng loạt (KiotViet). Bấm ô không mở/đóng chi tiết dòng.
      id: 'select',
      enableHiding: false,
      meta: { className: 'w-9 pe-0' },
      header: ({ table }) => (
        <Checkbox
          aria-label='Chọn tất cả nhà cung cấp trên trang'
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
      meta: { label: 'Mã nhà cung cấp' },
      header: () => <DocSortHeader title='Mã nhà cung cấp' field='code' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='text-primary font-medium'>{row.original.code}</span>,
    },
    {
      accessorKey: 'name',
      enableHiding: false,
      meta: { label: 'Tên nhà cung cấp', className: 'min-w-56' },
      header: () => <DocSortHeader title='Tên nhà cung cấp' field='name' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
    },
    text('phone', 'Điện thoại'),
    text('email', 'Email'),
    text('groupName', 'Nhóm nhà cung cấp'),
    text('contactPerson', 'Người liên hệ'),
    text('taxCode', 'Mã số thuế'),
    text('address', 'Địa chỉ'),
    ...(showDebt ? [debtColumn(sort, onSort)] : []),
    ...(showPurchase
      ? [
          {
            accessorKey: 'totalPurchase',
            enableHiding: false,
            meta: { label: 'Tổng mua', className: 'text-end' },
            header: () => <DocSortHeader title='Tổng mua' field='totalPurchase' sort={sort} onSort={onSort} />,
            cell: ({ row }) => <span className='tabular-nums'>{money(row.original.totalPurchase)}</span>,
          } satisfies ColumnDef<SupplierListItem>,
        ]
      : []),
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
