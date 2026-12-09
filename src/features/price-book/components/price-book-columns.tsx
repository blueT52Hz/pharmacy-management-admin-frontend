import { createContext, useContext } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import type { PriceRow } from '@/api/contract'
import type { PriceTableRow } from '../group-price-rows'
import { PriceCellInput } from './price-cell-input'

const num = 'text-end tabular-nums'
/** Nền rất nhạt cho cột giá sửa được — tách khỏi cột chỉ xem (Mã hàng, Tên hàng, ĐVT). */
const editableTd = 'bg-muted/30'

type GroupControls = {
  expanded: ReadonlySet<string>
  toggleExpansion: (id: string) => void
}

export const GroupControlsContext = createContext<GroupControls | null>(null)

function DrugName({ row: { kind, group, unit } }: { row: PriceTableRow }) {
  const controls = useContext(GroupControlsContext)
  if (kind === 'child') return <span className='text-muted-foreground ps-7'>↳ {unit.unitName}</span>
  if (group.units.length === 1 || !controls) return <span className='ps-5 font-medium'>{group.name}</span>
  const open = controls.expanded.has(group.drugId)
  return (
    <button type='button' aria-expanded={open} onClick={() => controls.toggleExpansion(group.drugId)}
      className='inline-flex items-center gap-1 text-start font-medium'>
      {open ? <ChevronDown className='size-4' /> : <ChevronRight className='size-4' />}{group.name}
    </button>
  )
}

/** Mã hàng, Tên hàng, ĐVT, Giá chung (sửa tại ô). `onCommit` lưu giá chung của một dòng (đơn vị). */
export function buildPriceColumns(onCommit: (row: PriceRow, price: number) => Promise<void>): ColumnDef<PriceTableRow>[] {
  return [
    {
      id: 'code', header: 'Mã hàng', meta: { label: 'Mã hàng' },
      cell: ({ row: { original } }) => original.kind === 'parent' && (
        <span className='text-muted-foreground font-mono text-xs'>{original.group.code}</span>
      ),
    },
    { id: 'name', header: 'Tên hàng', enableHiding: false, cell: ({ row }) => <DrugName row={row.original} /> },
    { id: 'unitName', header: 'ĐVT', meta: { label: 'ĐVT' }, cell: ({ row }) => row.original.unit.unitName },
    {
      id: 'general', header: 'Giá chung', enableHiding: false, meta: { className: num, tdClassName: editableTd },
      cell: ({ row }) => (
        <PriceCellInput value={row.original.unit.generalPrice} onCommit={(p) => onCommit(row.original.unit, p)} />
      ),
    },
  ]
}
