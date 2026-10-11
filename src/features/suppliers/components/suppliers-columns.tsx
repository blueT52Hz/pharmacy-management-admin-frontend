import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { Supplier } from '@/api/contract'
import { activeStatusValue } from '@/lib/client-table-filters'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<Supplier, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

export const suppliersColumns: ColumnDef<Supplier>[] = [
  {
    accessorKey: 'code',
    header: header('Mã'),
    cell: ({ row }) => (
      <div className='font-mono text-sm'>{row.getValue('code')}</div>
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'name',
    header: header('Tên nhà cung cấp'),
    cell: ({ row }) => (
      <div className='flex flex-col'>
        <span className='font-medium'>{row.original.name}</span>
        <span className='text-muted-foreground text-xs'>
          {row.original.address}
        </span>
      </div>
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'taxCode',
    header: header('Mã số thuế'),
    cell: ({ row }) => (
      <span className='font-mono text-sm'>{row.original.taxCode}</span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'phone',
    header: header('Điện thoại'),
    enableSorting: false,
  },
  {
    accessorKey: 'contactPerson',
    header: header('Người liên hệ'),
    enableSorting: false,
  },
  {
    // id 'isActive' khớp với cột mà ClientTableToolbar tìm để lọc trạng thái.
    id: 'isActive',
    accessorFn: (row) => activeStatusValue(row.isActive),
    filterFn: 'arrIncludesSome',
    header: header('Trạng thái'),
    cell: ({ row }) =>
      row.original.isActive ? (
        <Badge variant='outline'>Đang hợp tác</Badge>
      ) : (
        <Badge variant='secondary' className='text-muted-foreground'>
          Ngừng hợp tác
        </Badge>
      ),
    enableSorting: false,
  },
  {
    id: 'actions',
    cell: ({ row }) => <DataTableRowActions row={row} />,
  },
]
