import { type Column, type ColumnDef } from '@tanstack/react-table'
import type { StockBatchRow } from '@/api/contract'
import { expiryStatus } from '@/lib/expiry'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { DataTableColumnHeader } from '@/components/data-table'
import { ExpiryBadge } from '@/components/expiry-badge'

const header =
  (title: string) =>
  ({ column }: { column: Column<StockBatchRow, unknown> }) => (
    <DataTableColumnHeader column={column} title={title} />
  )

/** formatQty nhận dòng tồn và trả "2 hộp 3 vỉ 5 viên" (cần bộ quy đổi của thuốc). */
export function createStockColumns(
  formatQty: (row: StockBatchRow) => string
): ColumnDef<StockBatchRow>[] {
  return [
    {
      id: 'drugCode',
      accessorFn: (r) => r.drugCode,
      header: header('Mã thuốc'),
      cell: ({ row }) => (
        <span className='font-mono text-sm'>{row.original.drugCode}</span>
      ),
    },
    {
      id: 'drugName',
      accessorFn: (r) => r.drugName,
      header: header('Tên thuốc'),
      cell: ({ row }) => (
        <span className='font-medium'>{row.original.drugName}</span>
      ),
    },
    {
      id: 'lotNumber',
      accessorFn: (r) => r.lot.lotNumber,
      header: header('Số lô'),
      cell: ({ row }) => (
        <span className='font-mono text-sm'>{formatLotNumber(row.original.lot.lotNumber)}</span>
      ),
    },
    {
      id: 'mfgDate',
      accessorFn: (r) => r.lot.mfgDate,
      header: header('NSX'),
      cell: ({ row }) => formatIsoDate(row.original.lot.mfgDate),
      enableSorting: false,
    },
    {
      // Chuỗi ISO so sánh đúng thứ tự thời gian → sort mặc định theo chuỗi là đúng.
      id: 'expDate',
      accessorFn: (r) => r.lot.expDate,
      header: header('HSD'),
      cell: ({ row }) => (
        <div className='flex items-center gap-2'>
          <span>{formatIsoDate(row.original.lot.expDate)}</span>
          <ExpiryBadge expDate={row.original.lot.expDate} />
        </div>
      ),
    },
    {
      id: 'qtyOnHand',
      accessorFn: (r) => r.qtyOnHand,
      header: header('Tồn'),
      cell: ({ row }) => (
        <div className='flex flex-col'>
          <span className='font-medium'>{formatQty(row.original)}</span>
          <span className='text-muted-foreground text-xs'>
            {row.original.qtyOnHand.toLocaleString('vi-VN')}{' '}
            {row.original.baseUnitName.toLowerCase()}
          </span>
        </div>
      ),
    },
    {
      id: 'baseUnitName',
      accessorFn: (r) => r.baseUnitName,
      header: header('Đơn vị gốc'),
      enableSorting: false,
    },
    {
      // Cột ẩn chỉ để lọc theo mức hạn dùng (FacetedFilter + nút "cận hạn").
      id: 'expiryStatus',
      accessorFn: (r) => expiryStatus(r.lot.expDate),
      filterFn: 'arrIncludesSome',
      enableHiding: false,
      enableSorting: false,
    },
  ]
}
