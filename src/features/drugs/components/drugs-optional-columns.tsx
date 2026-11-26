import { type ColumnDef } from '@tanstack/react-table'
import {
  DOSAGE_FORM_LABELS, MAX_STOCK_DEFAULT,
  type DrugListItem, type DrugUnitConversion,
} from '@/api/contract'
import { useRoutes } from '@/api/hooks/use-routes'
import { useUnits } from '@/api/hooks/use-units'
import { formatMoney, formatMoneyOrDash } from '@/lib/format-display'
import { Badge } from '@/components/ui/badge'
import { DataTableColumnHeader } from '@/components/data-table'
import { BeMissingIf } from './be-missing-if'
import { branchSortLocked, stockLimitsOf } from './branch-stock-format'
import { SortHeader } from './drugs-control-columns'

/** Tên đơn vị gốc — tra từ useUnits trong cell (giống CategoryCell). */
function BaseUnitCell({ unitId }: { unitId: string }) {
  const { data: units } = useUnits()
  return <span>{units?.find((u) => u.id === unitId)?.name ?? '—'}</span>
}

/** Tên đường dùng tra từ danh mục (giống BaseUnitCell). */
function RouteCell({ routeId }: { routeId?: string }) {
  const { data: routes } = useRoutes()
  return <span>{routeId ? (routes?.find((r) => r.id === routeId)?.name ?? '—') : '—'}</span>
}

/** Ví dụ: "Hộp (100) · Vỉ (10) · Viên (1)" — lớn trước nhỏ sau. */
function UnitsCell({ conversions }: { conversions: DrugUnitConversion[] }) {
  const { data: units } = useUnits()
  const text = [...conversions]
    .sort((a, b) => b.factor - a.factor)
    .map((c) => `${units?.find((u) => u.id === c.unitId)?.name ?? '?'} (${c.factor})`)
    .join(' · ')
  return <span className='text-sm'>{text}</span>
}

type TextKey = 'registrationNumber' | 'genericName' | 'strength' | 'manufacturer' | 'countryOfOrigin' | 'packaging'

/** Cột chữ thuần; chuỗi rỗng (hàng thường) hiện "—". */
const textColumn = (key: TextKey, label: string): ColumnDef<DrugListItem> => ({
  accessorKey: key,
  header: ({ column }) => <DataTableColumnHeader column={column} title={label} />,
  cell: ({ row }) => (
    <span>{row.original[key] ? <BeMissingIf field={key}>{row.original[key]}</BeMissingIf> : '—'}</span>
  ),
  enableSorting: false,
  meta: { label },
})

/** Cột ẩn mặc định (DEFAULT_HIDDEN_COLUMNS) — bật qua nút "Hiển thị". */
export const drugsOptionalColumns: ColumnDef<DrugListItem>[] = [
  textColumn('registrationNumber', 'Số đăng ký'),
  textColumn('genericName', 'Hoạt chất'),
  textColumn('strength', 'Hàm lượng'),
  {
    id: 'dosageForm',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Dạng bào chế' />,
    cell: ({ row }) => {
      const f = row.original.dosageForm
      return <span>{f ? DOSAGE_FORM_LABELS[f] : '—'}</span>
    },
    enableSorting: false,
    meta: { label: 'Dạng bào chế' },
  },
  {
    id: 'route',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Đường dùng' />,
    cell: ({ row }) => <BeMissingIf field='routeId'><RouteCell routeId={row.original.routeId} /></BeMissingIf>,
    enableSorting: false,
    meta: { label: 'Đường dùng' },
  },
  textColumn('manufacturer', 'Hãng sản xuất'),
  textColumn('countryOfOrigin', 'Nước sản xuất'),
  textColumn('packaging', 'Quy cách đóng gói'),
  {
    id: 'baseUnit',
    header: ({ column }) => <DataTableColumnHeader column={column} title='ĐVT' />,
    cell: ({ row }) => <BaseUnitCell unitId={row.original.baseUnitId} />,
    enableSorting: false,
    meta: { label: 'ĐVT' },
  },
  {
    id: 'units',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Đơn vị' />,
    cell: ({ row }) => <UnitsCell conversions={row.original.conversions} />,
    enableSorting: false,
    meta: { label: 'Đơn vị quy đổi' },
  },
  {
    id: 'stockLimits',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Định mức tồn' />,
    cell: ({ row }) => {
      // Màn chi nhánh (BE): định mức chi nhánh; Toàn chuỗi = của từng chi nhánh — xem dòng con ▸.
      const limits = stockLimitsOf(row.original)
      if (!limits) return <span className='text-muted-foreground'>—</span>
      return (
        <span className='tabular-nums'>
          {limits.min.toLocaleString('vi-VN')} –{' '}
          <BeMissingIf field='maxStock' real={!!row.original.branchStock}>
            {limits.max === MAX_STOCK_DEFAULT ? '∞' : limits.max.toLocaleString('vi-VN')}
          </BeMissingIf>
        </span>
      )
    },
    enableSorting: false,
    meta: { label: 'Định mức tồn' },
  },
  {
    accessorKey: 'lastPurchaseCost',
    header: () => <SortHeader title='Giá nhập cuối' sortKey='lastPurchaseCost' align='end' beLocked={branchSortLocked('lastPurchaseCost')} />,
    cell: ({ row }) => {
      // Dòng BE: null = chưa có phiếu nhập CONFIRMED → "—".
      const be = row.original.branchStock
      return (
        <BeMissingIf field='lastPurchaseCost' real={!!be}>
          <span className='tabular-nums'>
            {be ? formatMoneyOrDash(be.lastPurchaseCost) : formatMoney(row.original.lastPurchaseCost)}
          </span>
        </BeMissingIf>
      )
    },
    enableSorting: false,
    meta: { label: 'Giá nhập cuối', className: 'text-end' },
  },
  {
    id: 'nationalDrugId',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Mã DQG' />,
    cell: ({ row }) => {
      const id = row.original.nationalDrugId
      return (
        <BeMissingIf field='nationalDrugId'>
          {id ? <span className='font-mono text-sm'>{id}</span> : <Badge variant='secondary'>Chưa ghép</Badge>}
        </BeMissingIf>
      )
    },
    enableSorting: false,
    meta: { label: 'Mã DQG' },
  },
  {
    id: 'rxFlags',
    header: ({ column }) => <DataTableColumnHeader column={column} title='Kê đơn/Kiểm soát' />,
    cell: ({ row }) => (
      <div className='flex flex-wrap gap-1'>
        {row.original.isPrescriptionOnly && <Badge variant='secondary'>Kê đơn</Badge>}
        {row.original.isControlled && (
          <Badge variant='outline' className='border-transparent bg-destructive/10 text-destructive'>
            <BeMissingIf field='isControlled'>Kiểm soát</BeMissingIf>
          </Badge>
        )}
      </div>
    ),
    enableSorting: false,
    meta: { label: 'Kê đơn/Kiểm soát' },
  },
]
