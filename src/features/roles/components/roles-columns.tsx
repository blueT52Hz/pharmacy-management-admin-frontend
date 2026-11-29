import { type Column, type ColumnDef } from '@tanstack/react-table'
import { ShieldCheck } from 'lucide-react'
import type { Role } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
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
      <Badge data-tour='roles-name' variant={row.original.isSystem ? 'default' : 'secondary'} className='gap-1'>
        <ShieldCheck className='size-3.5' />
        {row.original.name}
      </Badge>
    ),
    enableHiding: false,
  },
  {
    accessorKey: 'code',
    header: header('Mã'),
    cell: ({ row }) => <code className='text-xs'>{row.original.code}</code>,
  },
  {
    accessorKey: 'level',
    header: header('Cấp độ'),
    cell: ({ row }) => <span className='tabular-nums'>{row.original.level}</span>,
  },
  {
    accessorKey: 'permissionCount',
    header: header('Số quyền'),
    cell: ({ row }) => <span data-tour='roles-permission-count' className='tabular-nums'>{row.original.permissionCount}</span>,
  },
  {
    accessorKey: 'userCount',
    header: header('Người dùng'),
    cell: ({ row }) => <span className='tabular-nums'>{row.original.userCount}</span>,
  },
  {
    accessorKey: 'isSystem',
    header: header('Loại'),
    cell: ({ row }) => (row.original.isSystem ? <Badge variant='outline'>Hệ thống</Badge> : null),
  },
  {
    id: 'actions',
    cell: ({ row }) => <RoleRowActions role={row.original} />,
  },
]
