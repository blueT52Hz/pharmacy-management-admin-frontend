import { type ColumnDef } from '@tanstack/react-table'
import {
  DOSAGE_FORM_LABELS,
  type DrugUnitConversion,
  type DrugWithUnits,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useUnits } from '@/api/hooks/use-units'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { DataTableRowActions } from './data-table-row-actions'

const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

/** Giá ở đơn vị nhỏ nhất (factor = 1; nếu thiếu thì lấy factor nhỏ nhất). */
function smallestUnitConversion(
  conversions: DrugUnitConversion[]
): DrugUnitConversion | undefined {
  return [...conversions].sort((a, b) => a.factor - b.factor)[0]
}

function CategoryCell({ categoryId }: { categoryId: string }) {
  const { data } = useDrugCategories()
  return <span>{data?.find((c) => c.id === categoryId)?.name ?? '—'}</span>
}

/** Ví dụ: "Hộp (100) · Vỉ (10) · Viên (1)" — lớn trước nhỏ sau. */
function UnitsCell({ conversions }: { conversions: DrugUnitConversion[] }) {
  const { data: units } = useUnits()
  const text = [...conversions]
    .sort((a, b) => b.factor - a.factor)
    .map(
      (c) => `${units?.find((u) => u.id === c.unitId)?.name ?? '?'} (${c.factor})`
    )
    .join(' · ')
  return <span className='text-sm'>{text}</span>
}

export const drugsColumns: ColumnDef<DrugWithUnits>[] = [
  {
    accessorKey: 'code',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Mã thuốc' />
    ),
    cell: ({ row }) => (
      <div className='font-mono text-sm'>{row.getValue('code')}</div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: 'name',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Tên thuốc' />
    ),
    cell: ({ row }) => (
      <div className='flex flex-col'>
        <span className='font-medium'>{row.original.name}</span>
        <span className='text-muted-foreground text-xs'>
          {row.original.genericName} · {row.original.strength}
        </span>
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: 'dosageForm',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Dạng bào chế' />
    ),
    cell: ({ row }) => (
      <Badge variant='outline'>
        {DOSAGE_FORM_LABELS[row.original.dosageForm]}
      </Badge>
    ),
    enableSorting: false,
  },
  {
    // id phải là 'categoryId' để khớp columnFilters của useTableUrlState.
    accessorKey: 'categoryId',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Nhóm thuốc' />
    ),
    cell: ({ row }) => <CategoryCell categoryId={row.original.categoryId} />,
    enableSorting: false,
  },
  {
    id: 'units',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Đơn vị' />
    ),
    cell: ({ row }) => <UnitsCell conversions={row.original.conversions} />,
    enableSorting: false,
  },
  {
    id: 'sellPrice',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Giá bán (đơn vị nhỏ nhất)' />
    ),
    cell: ({ row }) => {
      const smallest = smallestUnitConversion(row.original.conversions)
      return (
        <span className='tabular-nums'>
          {smallest ? vnd.format(smallest.sellPrice) : '—'}
        </span>
      )
    },
    enableSorting: false,
  },
  {
    id: 'flags',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Phân loại' />
    ),
    cell: ({ row }) => (
      <div className='flex flex-wrap gap-1'>
        {row.original.isPrescriptionOnly && (
          <Badge variant='secondary'>Kê đơn</Badge>
        )}
        {row.original.isControlled && (
          <Badge
            variant='outline'
            className='border-transparent bg-destructive/10 text-destructive'
          >
            Kiểm soát
          </Badge>
        )}
      </div>
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'status',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title='Trạng thái' />
    ),
    cell: ({ row }) =>
      row.original.status === 'active' ? (
        <Badge variant='outline'>Đang kinh doanh</Badge>
      ) : (
        <Badge variant='secondary' className='text-muted-foreground'>
          Ngừng kinh doanh
        </Badge>
      ),
    enableSorting: false,
  },
  {
    id: 'actions',
    cell: ({ row }) => <DataTableRowActions row={row} />,
  },
]
