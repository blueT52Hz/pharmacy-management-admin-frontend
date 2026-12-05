import { type ColumnDef } from '@tanstack/react-table'
import { USER_STATUS_LABELS, type User } from '@/api/contract'
import { branchScopeOfRole } from '@/lib/branch-scope'
import { Badge } from '@/components/ui/badge'
import { UserRowActions } from './user-row-actions'

const dash = <span className='text-muted-foreground'>-</span>

function StatusBadge({ status }: { status: User['status'] }) {
  const ok = status === 'ACTIVE'
  return (
    <Badge
      variant='outline'
      className={
        ok
          ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          : 'border-destructive/30 text-destructive'
      }
    >
      {USER_STATUS_LABELS[status]}
    </Badge>
  )
}

export const usersColumns: ColumnDef<User>[] = [
  {
    id: 'fullName',
    header: 'Họ và tên',
    cell: ({ row: { original: u } }) => (
      <div className='flex flex-col'>
        <span className='font-medium'>{u.fullName}</span>
        {u.username && <span className='text-muted-foreground text-xs'>@{u.username}</span>}
      </div>
    ),
  },
  { id: 'phoneNumber', header: 'Số điện thoại', cell: ({ row }) => row.original.phoneNumber },
  { id: 'email', header: 'Email', cell: ({ row }) => row.original.email ?? dash },
  {
    id: 'role',
    header: 'Vai trò',
    cell: ({ row }) => <Badge variant='secondary'>{row.original.roleName}</Badge>,
  },
  {
    id: 'branch',
    header: 'Chi nhánh',
    cell: ({ row: { original: u } }) =>
      branchScopeOfRole(u.roleCode) === 'ALL' ? 'Tất cả chi nhánh' : (u.branchName ?? dash),
  },
  {
    id: 'status',
    header: 'Trạng thái',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  { id: 'actions', cell: ({ row }) => <UserRowActions user={row.original} /> },
]
