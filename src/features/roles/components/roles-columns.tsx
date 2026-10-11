import { type Column, type ColumnDef } from '@tanstack/react-table'
import { ShieldCheck } from 'lucide-react'
import type { Role } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { LongText } from '@/components/long-text'
import { RoleRowActions } from './role-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<Role, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

export const rolesColumns: ColumnDef<Role>[] = [
  {
    accessorKey: 'name',
    header: header('Vai trò'),
    cell: ({ row }) => (
      <Badge variant={row.original.isSystem ? 'default' : 'secondary'} className='gap-1'>
        <ShieldCheck className='size-3.5' />
        {row.original.name}
      </Badge>
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'description',
    header: header('Mô tả'),
    cell: ({ row }) => (
      <LongText className='max-w-64'>{row.original.description || '—'}</LongText>
    ),
    enableSorting: false,
  },
  {
    id: 'permissionCount',
    accessorFn: (r) => r.permissions.length,
    header: header('Số quyền'),
    cell: ({ getValue }) => <span className='tabular-nums'>{getValue<number>()}</span>,
  },
  {
    accessorKey: 'userCount',
    header: header('Người dùng'),
    cell: ({ row }) => <span className='tabular-nums'>{row.original.userCount}</span>,
  },
  {
    accessorKey: 'createdAt',
    header: header('Ngày tạo'),
    cell: ({ row }) => new Date(row.original.createdAt).toLocaleDateString('vi-VN'),
  },
  {
    id: 'actions',
    cell: ({ row }) => <RoleRowActions role={row.original} />,
  },
]
