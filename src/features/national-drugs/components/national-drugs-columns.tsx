import { useNavigate } from '@tanstack/react-router'
import type { ColumnDef, VisibilityState } from '@tanstack/react-table'
import { Check, Plus } from 'lucide-react'
import { specialControlTypeName, type NationalDrugRow } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LEAFLET_LEVEL_BADGE_CLASS, LEAFLET_LEVEL_LABELS } from '../leaflet-filter'
import { NationalDrugRowActions } from './national-drug-row-actions'

/** Nút "Thêm vào hàng hóa": chuyển sang /products, nơi drawer tạo thuốc tự mở và điền sẵn từ DQG. */
function AddToProductsButton({ row }: { row: NationalDrugRow }) {
  const navigate = useNavigate()
  const canCreate = useCan('product:create')
  if (!canCreate) return <span className='text-muted-foreground'>Chưa có</span>
  // Nút ghost cao h-7 = đúng chiều cao nhãn "Đã có" → mọi dòng cao bằng nhau, cột cuối không bị nặng.
  return (
    <Button
      size='sm'
      variant='ghost'
      className='text-primary hover:bg-primary/10 hover:text-primary -ms-2 h-7 gap-1 px-2'
      onClick={(e) => {
        e.stopPropagation()
        navigate({ to: '/products', search: { addNational: row.nationalDrugId } })
      }}
    >
      <Plus className='size-3.5' />
      Thêm vào hàng hóa
    </Button>
  )
}

/** Ô trống: gạch ngang mờ để không tranh chú ý với dữ liệu thật. */
const orDash = (v?: string) => v || <span className='text-muted-foreground/60'>-</span>

/** Chữ dài (hoạt chất, hàm lượng) cắt "…" để bảng không tràn; rê chuột xem đủ, bấm dòng xem trong hộp thoại. */
const truncated = (v?: string) =>
  v ? (
    <span className='block max-w-48 truncate' title={v}>
      {v}
    </span>
  ) : (
    orDash(v)
  )

/** Giống KiotViet: mặc định ẩn SĐK, Hãng SX, Nước SX — bật lại qua nút "Hiển thị". */
export const NATIONAL_DRUGS_DEFAULT_HIDDEN_COLUMNS: VisibilityState = {
  registrationNumber: false,
  manufacturerName: false,
  countryOfOrigin: false,
}

export const nationalDrugsColumns: ColumnDef<NationalDrugRow>[] = [
  {
    accessorKey: 'nationalDrugId',
    header: 'Mã DQG',
    meta: { label: 'Mã DQG' },
    cell: ({ row }) => (
      <span className='text-muted-foreground font-mono text-xs tabular-nums'>{row.original.nationalDrugId}</span>
    ),
  },
  {
    accessorKey: 'name',
    header: 'Tên thuốc',
    // Cột định danh chính — không cho ẩn.
    enableHiding: false,
    // Thuốc tự thêm nằm chung danh mục với thuốc DQG - gắn nhãn để phân biệt (lọc được ở ô "Nguồn").
    cell: ({ row }) => (
      <span className='inline-flex items-center gap-2'>
        <span className='font-medium'>{row.original.name}</span>
        {row.original.source === 'MANUAL' && <Badge variant='secondary'>Tự thêm</Badge>}
      </span>
    ),
  },
  {
    accessorKey: 'activeIngredient',
    header: 'Hoạt chất',
    meta: { label: 'Hoạt chất' },
    cell: ({ row }) => truncated(row.original.activeIngredient),
  },
  {
    accessorKey: 'strength',
    header: 'Hàm lượng',
    meta: { label: 'Hàm lượng' },
    cell: ({ row }) => truncated(row.original.strength),
  },
  { accessorKey: 'registrationNumber', header: 'Số đăng ký', meta: { label: 'Số đăng ký' } },
  {
    accessorKey: 'manufacturerName',
    header: 'Hãng SX',
    meta: { label: 'Hãng sản xuất' },
    cell: ({ row }) => orDash(row.original.manufacturerName),
  },
  {
    accessorKey: 'countryOfOrigin',
    header: 'Nước SX',
    meta: { label: 'Nước sản xuất' },
    cell: ({ row }) => orDash(row.original.countryOfOrigin),
  },
  {
    accessorKey: 'packaging',
    header: 'Quy cách',
    meta: { label: 'Quy cách đóng gói' },
    cell: ({ row }) => orDash(row.original.packaging),
  },
  {
    accessorKey: 'unitName',
    header: 'ĐVT',
    meta: { label: 'ĐVT' },
    cell: ({ row }) => orDash(row.original.unitName),
  },
  {
    accessorKey: 'specialControlType',
    header: 'Kiểm soát đặc biệt',
    meta: { label: 'Kiểm soát đặc biệt' },
    cell: ({ row }) => {
      const name = specialControlTypeName(row.original.specialControlType)
      return name ? <Badge variant='outline'>{name}</Badge> : <span className='text-muted-foreground/60'>-</span>
    },
  },
  {
    id: 'inStore',
    header: 'Trong cửa hàng',
    enableHiding: false,
    cell: ({ row }) =>
      row.original.linkedDrugId ? (
        // Nhãn mềm cùng kiểu trạng thái "hoàn tất" ở các màn khác (phiếu nhập, đơn hàng).
        <Badge
          variant='outline'
          className='h-7 gap-1 border-emerald-500/20 bg-emerald-500/10 px-2 text-emerald-700 dark:text-emerald-400'
        >
          <Check className='size-3.5' />
          Đã có
        </Badge>
      ) : (
        <AddToProductsButton row={row.original} />
      ),
  },
  {
    id: 'leafletLevel',
    header: 'HDSD',
    meta: { label: 'HDSD' },
    cell: ({ row }) => {
      const level = row.original.leafletLevel ?? 'NONE'
      return (
        <Badge variant='outline' className={LEAFLET_LEVEL_BADGE_CLASS[level]}>
          {LEAFLET_LEVEL_LABELS[level]}
        </Badge>
      )
    },
  },
  {
    id: 'actions',
    header: () => <span className='sr-only'>Thao tác</span>,
    enableHiding: false,
    cell: ({ row }) => <NationalDrugRowActions row={row.original} />,
  },
]
