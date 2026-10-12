import { type ColumnDef } from '@tanstack/react-table'
import { Package } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { useLocations } from '@/api/hooks/use-locations'
import { formatDateTime } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'

function LocationsCell({ ids }: { ids: string[] }) {
  const { data: locations } = useLocations()
  if (ids.length === 0) return <span>—</span>
  return <span>{ids.map((id) => locations?.find((l) => l.id === id)?.name ?? '?').join(', ')}</span>
}

/** Ảnh đầu tiên; không có ảnh → icon. Cột đầu bảng, hiện mặc định. */
export const drugImageColumn: ColumnDef<DrugListItem> = {
  id: 'image',
  header: () => <span className='sr-only'>Hình ảnh</span>,
  cell: ({ row }) => {
    const src = row.original.images[0]
    return src ? (
      <img src={src} alt={row.original.name} className='size-10 rounded object-cover' />
    ) : (
      <div className='bg-muted text-muted-foreground flex size-10 items-center justify-center rounded'>
        <Package className='size-4' />
      </div>
    )
  },
  enableSorting: false,
  meta: { label: 'Hình ảnh', className: 'w-14' },
}

/** Cột Spec A2. barcode/shortName/locations/weight ẩn mặc định; createdAt hiện mặc định. */
export const drugsExtraColumns: ColumnDef<DrugListItem>[] = [
  {
    id: 'barcode',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Mã vạch' />,
    cell: ({ row }) => <span className='font-mono text-sm'>{row.original.barcode || '—'}</span>,
    enableSorting: false,
    meta: { label: 'Mã vạch' },
  },
  {
    id: 'shortName',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Tên viết tắt' />,
    cell: ({ row }) => <span>{row.original.shortName || '—'}</span>,
    enableSorting: false,
    meta: { label: 'Tên viết tắt' },
  },
  {
    id: 'locations',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Vị trí' />,
    cell: ({ row }) => <LocationsCell ids={row.original.locationIds} />,
    enableSorting: false,
    meta: { label: 'Vị trí' },
  },
  {
    id: 'weight',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Trọng lượng' />,
    cell: ({ row }) => {
      const { weight, weightUnit } = row.original
      return <span className='tabular-nums'>{weight === undefined ? '—' : `${weight.toLocaleString('vi-VN')} ${weightUnit}`}</span>
    },
    enableSorting: false,
    meta: { label: 'Trọng lượng', className: 'text-end' },
  },
  {
    id: 'createdAt',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Thời gian tạo' />,
    cell: ({ row }) => <span className='tabular-nums text-sm'>{formatDateTime(row.original.createdAt)}</span>,
    enableSorting: false,
    meta: { label: 'Thời gian tạo' },
  },
]
