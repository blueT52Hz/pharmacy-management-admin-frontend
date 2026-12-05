import { type ColumnDef } from '@tanstack/react-table'
import { Package } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { useLocations } from '@/api/hooks/use-locations'
import { formatDateTime } from '@/lib/format-display'
import { DataTableColumnHeader } from '@/components/data-table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { BeMissingIf } from './be-missing-if'
import { branchSortLocked, formatStockoutDate } from './branch-stock-format'
import { SortHeader } from './drugs-control-columns'

function LocationsCell({ ids }: { ids: string[] }) {
  const { data: locations } = useLocations()
  if (ids.length === 0) return <span>-</span>
  return <span>{ids.map((id) => locations?.find((l) => l.id === id)?.name ?? '?').join(', ')}</span>
}

/** Ảnh đầu tiên; không có ảnh → icon. Rê chuột vào ảnh thì phóng to (như KiotViet). */
export const drugImageColumn: ColumnDef<DrugListItem> = {
  id: 'image',
  header: () => <span className='sr-only'>Hình ảnh</span>,
  cell: ({ row }) => {
    const src = row.original.images[0]
    return src ? (
      <Tooltip>
        <TooltipTrigger asChild>
          <img src={src} alt={row.original.name} className='size-10 rounded object-cover' />
        </TooltipTrigger>
        <TooltipContent side='right' className='bg-popover border p-1 [&>span]:hidden'>
          <img src={src} alt='' className='size-56 rounded object-contain' />
        </TooltipContent>
      </Tooltip>
    ) : (
      <div className='bg-muted text-muted-foreground flex size-10 items-center justify-center rounded'>
        <Package className='size-4' />
      </div>
    )
  },
  enableSorting: false,
  meta: { label: 'Hình ảnh', className: 'w-14' },
}

/** Cột Spec A2. barcode/locations/weight ẩn mặc định; shortName/createdAt/stockoutDate hiện mặc định (như KiotViet). */
export const drugsExtraColumns: ColumnDef<DrugListItem>[] = [
  {
    id: 'barcode',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Mã vạch' />,
    cell: ({ row }) => <span className='font-mono text-sm'>{row.original.barcode || '-'}</span>,
    enableSorting: false,
    meta: { label: 'Mã vạch' },
  },
  {
    id: 'shortName',
    header: () => <SortHeader title='Tên viết tắt' sortKey='shortName' />,
    cell: ({ row }) => (
      <span>{row.original.shortName ? <BeMissingIf field='shortName'>{row.original.shortName}</BeMissingIf> : '-'}</span>
    ),
    enableSorting: false,
    meta: { label: 'Tên viết tắt' },
  },
  {
    id: 'locations',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Vị trí' />,
    cell: ({ row }) => <BeMissingIf field='locationIds'><LocationsCell ids={row.original.locationIds} /></BeMissingIf>,
    enableSorting: false,
    meta: { label: 'Vị trí' },
  },
  {
    id: 'weight',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Trọng lượng' />,
    cell: ({ row }) => {
      const { weight, weightUnit } = row.original
      if (weight === undefined) return <span className='tabular-nums'>-</span>
      return (
        <span className='tabular-nums'>
          <BeMissingIf field='weight'>{`${weight.toLocaleString('vi-VN')} ${weightUnit}`}</BeMissingIf>
        </span>
      )
    },
    enableSorting: false,
    meta: { label: 'Trọng lượng', className: 'text-end' },
  },
  {
    id: 'createdAt',
    header: () => <SortHeader title='Thời gian tạo' sortKey='createdAt' />,
    cell: ({ row }) => <span className='tabular-nums text-sm'>{formatDateTime(row.original.createdAt)}</span>,
    enableSorting: false,
    meta: { label: 'Thời gian tạo' },
  },
  {
    id: 'stockoutDate',
    header: () => <SortHeader title='Dự kiến hết hàng' sortKey='stockoutDate' beLocked={branchSortLocked('stockoutDate')} />,
    cell: ({ row }) => {
      const { stockoutDate, qtyOnHand, branchStock } = row.original
      // Dòng BE (`/stock/branch-products`) là số thật; còn lại chế độ BE suy từ tồn minh hoạ → đỏ gạch ngang.
      const real = !!branchStock
      if (qtyOnHand <= 0) {
        return <BeMissingIf field='stockoutDate' real={real}><span className='text-destructive text-sm'>Đã hết</span></BeMissingIf>
      }
      // Chỉ lấy phần ngày "dd/MM/yyyy"; không có lượng bán trong 30 ngày → không ước lượng được.
      return (
        <span className='tabular-nums text-sm'>
          {stockoutDate ? <BeMissingIf field='stockoutDate' real={real}>{formatStockoutDate(stockoutDate)}</BeMissingIf> : '-'}
        </span>
      )
    },
    enableSorting: false,
    meta: { label: 'Dự kiến hết hàng' },
  },
]
