import type { ColumnDef } from '@tanstack/react-table'
import type { SupplierListItem, SupplierSort } from '@/api/contract'
import { isSupplierFieldMissing } from '@/api/contract/be-missing-fields'
import { isRealDomain } from '@/api/real-domains'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { DocSortHeader } from '@/components/stock-doc/doc-sort-header'
import { money } from '@/lib/format-money'
import { SupplierGroupText, SupplierMoneyCell } from './supplier-be-display'

export { money }
const dash = <span className='text-muted-foreground'>—</span>

/** Ẩn mặc định — bật được ở "Ẩn hiện cột". */
export const SUPPLIERS_DEFAULT_HIDDEN = {
  groupName: false, contactPerson: false, taxCode: false, address: false, isActive: false,
}

/** showDebt: có quyền supplier-debt:read — không có thì bỏ hẳn cột nợ. */
type Opts = { sort: string; onSort: (key: SupplierSort) => void; showDebt: boolean }
type TextKey = 'phone' | 'email' | 'groupName' | 'contactPerson' | 'taxCode' | 'address'

const text = (key: TextKey, label: string): ColumnDef<SupplierListItem> => ({
  accessorKey: key,
  header: label,
  meta: { label },
  // Nhóm NCC: BE chưa có → tên minh hoạ đỏ gạch ngang (chế độ BE).
  cell: ({ row }) =>
    key === 'groupName'
      ? <SupplierGroupText id={row.original.id} name={row.original.groupName} />
      : row.original[key] || dash,
})

/** Chế độ BE: BE không sắp theo Tổng mua/Nợ → tiêu đề không bấm được; thiếu phiếu nhập BE thì bọc BeMissing. */
const lockedHeader = (title: string, field: 'totalPurchase' | 'currentDebt') =>
  isSupplierFieldMissing(field) ? <BeMissing>{title}</BeMissing> : <span title='BE chưa hỗ trợ sắp xếp theo cột này'>{title}</span>

const debtColumn = (sort: string, onSort: Opts['onSort']): ColumnDef<SupplierListItem> => ({
  accessorKey: 'currentDebt',
  enableHiding: false,
  meta: { label: 'Nợ cần trả hiện tại', className: 'text-end' },
  header: () =>
    isRealDomain('supplier')
      ? lockedHeader('Nợ cần trả hiện tại', 'currentDebt')
      : <DocSortHeader title='Nợ cần trả hiện tại' field='currentDebt' sort={sort} onSort={onSort} />,
  cell: ({ row }) => <SupplierMoneyCell id={row.original.id} field='currentDebt' value={row.original.currentDebt} />,
})

/** Cột như KiotViet: Mã NCC · Tên NCC · Điện thoại · Email · Nợ cần trả hiện tại · Tổng mua (+ cột bật thêm). */
export function buildSuppliersColumns({ sort, onSort, showDebt }: Opts): ColumnDef<SupplierListItem>[] {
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
    {
      accessorKey: 'totalPurchase',
      enableHiding: false,
      meta: { label: 'Tổng mua', className: 'text-end' },
      header: () =>
        isRealDomain('supplier')
          ? lockedHeader('Tổng mua', 'totalPurchase')
          : <DocSortHeader title='Tổng mua' field='totalPurchase' sort={sort} onSort={onSort} />,
      cell: ({ row }) => <SupplierMoneyCell id={row.original.id} field='totalPurchase' value={row.original.totalPurchase} />,
    },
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
