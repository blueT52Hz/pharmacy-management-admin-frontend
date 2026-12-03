import { type ColumnDef } from '@tanstack/react-table'
import type { Unit } from '@/api/contract'
import { UnitNationalCodeCell } from './unit-national-code-cell'
import { UnitRowActions } from './unit-row-actions'

export const unitsColumns: ColumnDef<Unit>[] = [
  {
    id: 'code',
    header: 'Mã',
    cell: ({ row }) => <span className='font-mono text-sm'>{row.original.code}</span>,
  },
  {
    id: 'name',
    header: 'Tên đơn vị',
    cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
  },
  {
    id: 'nationalUnitCode',
    header: 'Mã CSDL Dược',
    cell: ({ row }) => <UnitNationalCodeCell unit={row.original} />,
  },
  {
    id: 'note',
    header: 'Ghi chú',
    cell: ({ row }) =>
      row.original.note ? (
        <span className='line-clamp-2 max-w-96 whitespace-normal' title={row.original.note}>
          {row.original.note}
        </span>
      ) : (
        <span className='text-muted-foreground'>—</span>
      ),
  },
  { id: 'actions', cell: ({ row }) => <UnitRowActions unit={row.original} /> },
]
