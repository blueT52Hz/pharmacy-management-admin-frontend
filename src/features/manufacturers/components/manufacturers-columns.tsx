import { type ColumnDef } from '@tanstack/react-table'
import { BRANCH_STATUS_LABELS, type Manufacturer } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { ManufacturerRowActions } from './manufacturer-row-actions'

const dash = <span className='text-muted-foreground'>-</span>

function StatusBadge({ status }: { status: Manufacturer['status'] }) {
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

export const manufacturersColumns: ColumnDef<Manufacturer>[] = [
  {
    id: 'code',
    header: 'Mã',
    cell: ({ row }) =>
      row.original.code ? <span className='font-mono text-sm'>{row.original.code}</span> : dash,
  },
  {
    id: 'name',
    header: 'Tên nhà sản xuất',
    cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
  },
  { id: 'country', header: 'Quốc gia', cell: ({ row }) => row.original.country ?? dash },
  {
    id: 'address',
    header: 'Địa chỉ',
    cell: ({ row }) =>
      row.original.address ? (
        <span className='line-clamp-2 max-w-72 whitespace-normal' title={row.original.address}>
          {row.original.address}
        </span>
      ) : (
        dash
      ),
  },
  {
    id: 'status',
    header: 'Trạng thái',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  { id: 'actions', cell: ({ row }) => <ManufacturerRowActions manufacturer={row.original} /> },
]
