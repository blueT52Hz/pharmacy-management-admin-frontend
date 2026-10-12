import { useNavigate } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { Plus } from 'lucide-react'
import type { NationalDrugRow } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

/** Nút "Thêm vào hàng hóa": chuyển sang /products, nơi drawer tạo thuốc tự mở và điền sẵn từ DQG. */
function AddToProductsButton({ row }: { row: NationalDrugRow }) {
  const navigate = useNavigate()
  const canCreate = useCan('drug:create')
  if (!canCreate) return <span className='text-muted-foreground'>Chưa có</span>
  return (
    <Button
      size='sm'
      variant='outline'
      onClick={() => navigate({ to: '/products', search: { addNational: row.nationalDrugId } })}
    >
      <Plus className='size-4' />
      Thêm vào hàng hóa
    </Button>
  )
}

export const nationalDrugsColumns: ColumnDef<NationalDrugRow>[] = [
  {
    accessorKey: 'nationalDrugId',
    header: 'Mã DQG',
    cell: ({ row }) => <span className='font-mono text-xs'>{row.original.nationalDrugId}</span>,
  },
  {
    accessorKey: 'name',
    header: 'Tên thuốc',
    cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
  },
  { accessorKey: 'activeIngredient', header: 'Hoạt chất' },
  { accessorKey: 'strength', header: 'Hàm lượng' },
  { accessorKey: 'registrationNumber', header: 'Số đăng ký' },
  {
    accessorKey: 'manufacturerName',
    header: 'Hãng SX',
    cell: ({ row }) => row.original.manufacturerName ?? '—',
  },
  {
    accessorKey: 'countryOfOrigin',
    header: 'Nước SX',
    cell: ({ row }) => row.original.countryOfOrigin ?? '—',
  },
  {
    accessorKey: 'packaging',
    header: 'Quy cách',
    cell: ({ row }) => row.original.packaging ?? '—',
  },
  {
    accessorKey: 'unitName',
    header: 'ĐVT',
    cell: ({ row }) => row.original.unitName ?? '—',
  },
  {
    id: 'inStore',
    header: 'Trong cửa hàng',
    cell: ({ row }) =>
      row.original.linkedDrugId ? (
        <Badge className='bg-emerald-600'>Đã có</Badge>
      ) : (
        <AddToProductsButton row={row.original} />
      ),
  },
]
