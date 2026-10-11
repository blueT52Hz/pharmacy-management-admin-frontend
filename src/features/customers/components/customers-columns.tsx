import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { Customer } from '@/api/contract'
import { activeStatusValue } from '@/lib/client-table-filters'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { LongText } from '@/components/long-text'
import { DataTableRowActions } from './data-table-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<Customer, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

export const customersColumns: ColumnDef<Customer>[] = [
  {
    accessorKey: 'name',
    header: header('Tên khách hàng'),
    cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
    enableHiding: false,
  },
  {
    accessorKey: 'phone',
    header: header('Điện thoại'),
    cell: ({ row }) => (
      <span className='tabular-nums'>{row.original.phone || '—'}</span>
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'address',
    header: header('Địa chỉ'),
    cell: ({ row }) => (
      <LongText className='max-w-56'>{row.original.address || '—'}</LongText>
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'note',
    header: header('Ghi chú'),
    cell: ({ row }) => (
      <LongText className='max-w-56'>{row.original.note || '—'}</LongText>
    ),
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
        <Badge variant='outline'>Đang theo dõi</Badge>
      ) : (
        <Badge variant='secondary' className='text-muted-foreground'>
          Ngừng theo dõi
        </Badge>
      ),
    enableSorting: false,
  },
  {
    id: 'actions',
    cell: ({ row }) => <DataTableRowActions row={row} />,
  },
]
