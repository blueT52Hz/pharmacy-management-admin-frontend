import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { User } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useRoles } from '@/api/hooks/use-roles'
import { activeStatusValue } from '@/lib/client-table-filters'
import { grantsAllBranches } from '@/lib/rbac-guards'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { UserRowActions } from './user-row-actions'

const header =
  (title: string) =>
  ({ column }: { column: Column<User, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

function RoleBadges({ roleIds }: { roleIds: string[] }) {
  const { data: roles = [] } = useRoles()
  const mine = roles.filter((r) => roleIds.includes(r.id))
  if (mine.length === 0) {
    return <span className='text-muted-foreground'>Chưa có vai trò</span>
  }
  return (
    <div className='flex flex-wrap gap-1'>
      {mine.map((r) => (
        <Badge key={r.id} variant={r.isSystem ? 'default' : 'secondary'}>
          {r.name}
        </Badge>
      ))}
    </div>
  )
}

function BranchCell({ user }: { user: User }) {
  const { data: roles = [] } = useRoles()
  const { data: branches = [] } = useBranches()
  if (grantsAllBranches(user.roleIds, roles)) return <span>Tất cả</span>
  const names = branches.filter((b) => user.branchIds.includes(b.id)).map((b) => b.name)
  return <span>{names.join(', ') || '—'}</span>
}

export const usersColumns: ColumnDef<User>[] = [
  {
    accessorKey: 'fullName',
    header: header('Họ và tên'),
    cell: ({ row }) => <span className='font-medium'>{row.original.fullName}</span>,
    enableHiding: false,
  },
  {
    accessorKey: 'username',
    header: header('Tài khoản'),
    cell: ({ row }) => (
      <span className='text-muted-foreground'>@{row.original.username}</span>
    ),
  },
  { accessorKey: 'email', header: header('Email'), enableSorting: false },
  {
    // Lọc faceted theo vai trò: khớp nếu user có BẤT KỲ role nào được chọn.
    id: 'roleIds',
    accessorFn: (u) => u.roleIds,
    filterFn: (row, _id, value: string[]) =>
      value.some((v) => row.original.roleIds.includes(v)),
    header: header('Vai trò'),
    cell: ({ row }) => <RoleBadges roleIds={row.original.roleIds} />,
    enableSorting: false,
  },
  {
    id: 'branches',
    header: header('Chi nhánh'),
    cell: ({ row }) => <BranchCell user={row.original} />,
    enableSorting: false,
  },
  {
    // id 'isActive' khớp cột mà ClientTableToolbar lọc trạng thái.
    id: 'isActive',
    accessorFn: (row) => activeStatusValue(row.isActive),
    filterFn: 'arrIncludesSome',
    header: header('Trạng thái'),
    cell: ({ row }) =>
      row.original.isActive ? (
        <Badge
          variant='outline'
          className='border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
        >
          Hoạt động
        </Badge>
      ) : (
        <Badge variant='outline' className='border-destructive/30 text-destructive'>
          Đã khoá
        </Badge>
      ),
    enableSorting: false,
  },
  {
    id: 'actions',
    cell: ({ row }) => <UserRowActions user={row.original} />,
  },
]
