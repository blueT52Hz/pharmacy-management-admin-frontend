import { type ColumnDef } from '@tanstack/react-table'
import { BRANCH_STATUS_LABELS, type Branch } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { BranchRowActions } from './branch-row-actions'

const dash = <span className='text-muted-foreground'>—</span>

function StatusBadge({ status }: { status: Branch['status'] }) {
  const ok = status === 'ACTIVE'
  return (
    <Badge
      variant='outline'
      className={
        ok
          ? 'border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          : 'border-muted-foreground/30 text-muted-foreground'
      }
    >
      {BRANCH_STATUS_LABELS[status]}
    </Badge>
  )
}

export const branchesColumns: ColumnDef<Branch>[] = [
  {
    id: 'code',
    header: 'Mã',
    cell: ({ row }) => <span className='font-mono text-sm'>{row.original.code}</span>,
  },
  {
    id: 'name',
    header: 'Tên chi nhánh',
    cell: ({ row: { original: b } }) => (
      <div className='flex flex-col'>
        <span className='font-medium'>{b.name}</span>
        {b.email && <span className='text-muted-foreground text-xs'>{b.email}</span>}
      </div>
    ),
  },
  { id: 'phone', header: 'Số điện thoại', cell: ({ row }) => row.original.phone },
  {
    id: 'address',
    header: 'Địa chỉ',
    cell: ({ row }) => (
      <span className='line-clamp-2 max-w-72 whitespace-normal' title={row.original.address}>
        {row.original.address}
      </span>
    ),
  },
  { id: 'openingHours', header: 'Giờ mở cửa', cell: ({ row }) => row.original.openingHours ?? dash },
  {
    id: 'status',
    header: 'Trạng thái',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  { id: 'actions', cell: ({ row }) => <BranchRowActions branch={row.original} /> },
]
