import { type ColumnDef, type VisibilityState } from '@tanstack/react-table'
import { DRUG_TYPE_LABELS, type DrugListItem } from '@/api/contract'
import { isBeMissing } from '@/api/contract/be-missing-fields'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { BeMissingIf } from './be-missing-if'
import { drugFavouriteColumn, drugSelectColumn, SortHeader } from './drugs-control-columns'
import { drugImageColumn, drugsExtraColumns } from './drugs-extra-columns'
import { drugsOptionalColumns } from './drugs-optional-columns'

/** Cột tuỳ chọn tắt sẵn; user bật qua nút "Hiển thị" (lưu localStorage). */
export const DEFAULT_HIDDEN_COLUMNS: VisibilityState = {
  registrationNumber: false, genericName: false, strength: false, manufacturer: false,
  countryOfOrigin: false, packaging: false, route: false, baseUnit: false,
  stockLimits: false, lastPurchaseCost: false, nationalDrugId: false, rxFlags: false,
  dosageForm: false, units: false,
  // Loại hàng ẩn mặc định như KiotViet.
  type: false,
  // Cột Spec A2 ẩn mặc định (image/shortName/createdAt hiện mặc định như KiotViet).
  barcode: false, locations: false, weight: false,
  // F22: ở 1440 px bảng rộng hơn khung → Giá vốn / Tồn kho bị đẩy ra ngoài. Ẩn sẵn hai cột ít dùng (bật lại ở "Hiển thị").
  shortName: false, createdAt: false,
}

function CategoryCell({ categoryId }: { categoryId: string }) {
  const { data } = useDrugCategories()
  return <span>{data?.find((c) => c.id === categoryId)?.name ?? '—'}</span>
}

/** Giá bán ở đơn vị gốc (conversion có unitId = baseUnitId). */
function baseSellPrice(d: DrugListItem): number | undefined {
  return d.conversions.find((c) => c.unitId === d.baseUnitId)?.sellPrice
}

const baseColumns: ColumnDef<DrugListItem>[] = [
  {
    accessorKey: 'code',
    header: () => <SortHeader title='Mã hàng' sortKey='code' />,
    cell: ({ row }) => <div className='font-mono text-sm'>{row.original.code}</div>,
    enableSorting: false,
    enableHiding: false,
    meta: { label: 'Mã hàng' },
  },
  {
    accessorKey: 'name',
    header: () => <SortHeader title='Tên hàng' sortKey='name' />,
    cell: ({ row }) => {
      const d = row.original
      // Hàng thường không có hoạt chất/hàm lượng → bỏ dòng phụ thay vì in " · ".
      const sub = [d.genericName, d.strength].filter(Boolean).join(' · ')
      return (
        // F22: giới hạn bề rộng tên (xuống dòng) để các cột số liệu vẫn nằm trong khung ở màn 1440 px.
        <div className='flex min-w-40 max-w-64 flex-col whitespace-normal'>
          <span className='font-medium'>{d.name}</span>
          {sub && <span className='text-muted-foreground line-clamp-1 text-xs' title={sub}>{sub}</span>}
        </div>
      )
    },
    enableSorting: false,
    enableHiding: false,
    meta: { label: 'Tên hàng' },
  },
  {
    accessorKey: 'categoryId',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Nhóm hàng' />,
    cell: ({ row }) => (
      <div className='max-w-32 truncate'>
        <CategoryCell categoryId={row.original.categoryId} />
      </div>
    ),
    enableSorting: false,
    meta: { label: 'Nhóm hàng' },
  },
  {
    accessorKey: 'type',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Loại hàng' />,
    cell: ({ row }) => <BeMissingIf field='type'>{DRUG_TYPE_LABELS[row.original.type]}</BeMissingIf>,
    enableSorting: false,
    meta: { label: 'Loại hàng' },
  },
  {
    id: 'price',
    // Giá bán là số thật (BE salePrice, đã nạp vào store mock) nên sắp theo giá vẫn đúng — không khoá.
    header: () => <SortHeader title='Giá bán' sortKey='price' align='end' />,
    cell: ({ row }) => {
      const price = baseSellPrice(row.original)
      return <span className='tabular-nums'>{price === undefined ? '—' : formatMoney(price)}</span>
    },
    enableSorting: false,
    meta: { label: 'Giá bán', className: 'text-end' },
  },
  {
    accessorKey: 'avgCost',
    header: () => <SortHeader title='Giá vốn' sortKey='avgCost' align='end' beLocked={isBeMissing('avgCost')} />,
    cell: ({ row }) => (
      <BeMissingIf field='avgCost'><span className='tabular-nums'>{formatMoney(row.original.avgCost)}</span></BeMissingIf>
    ),
    enableSorting: false,
    meta: { label: 'Giá vốn', className: 'text-end' },
  },
  {
    accessorKey: 'qtyOnHand',
    header: () => <SortHeader title='Tồn kho' sortKey='qtyOnHand' align='end' beLocked={isBeMissing('qtyOnHand')} />,
    cell: ({ row }) => {
      const d = row.original
      return (
        <BeMissingIf field='qtyOnHand'>
          <span className={cn('tabular-nums', d.qtyOnHand < d.minStock && 'text-destructive font-medium')}>
            {d.qtyOnHand.toLocaleString('vi-VN')}
          </span>
        </BeMissingIf>
      )
    },
    enableSorting: false,
    meta: { label: 'Tồn kho', className: 'text-end' },
  },
  {
    accessorKey: 'status',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Trạng thái' />,
    cell: ({ row }) =>
      row.original.status === 'active' ? (
        <Badge variant='outline'>Đang kinh doanh</Badge>
      ) : (
        <Badge variant='secondary' className='text-muted-foreground'>
          Ngừng kinh doanh
        </Badge>
      ),
    enableSorting: false,
    meta: { label: 'Trạng thái' },
  },
]

/**
 * Thứ tự như KiotViet: checkbox, sao, ảnh, rồi các cột dữ liệu.
 * Thao tác từng hàng nằm trong dòng mở rộng; thao tác hàng loạt hiện khi tick checkbox.
 */
export const drugsColumns: ColumnDef<DrugListItem>[] = [
  drugSelectColumn, drugFavouriteColumn, drugImageColumn, ...baseColumns, ...drugsOptionalColumns, ...drugsExtraColumns,
]
