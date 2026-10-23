import { useState } from 'react'
import { getCoreRowModel, useReactTable, type ColumnDef, type PaginationState } from '@tanstack/react-table'
import type { ProductStockRow } from '@/api/contract'
import { useProductStock } from '@/api/hooks/use-stock-batches'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTablePagination } from '@/components/data-table'
import { STICKY_TABLE_HEADER_CLASS, STICKY_TABLE_HEAD_CELL_CLASS } from '@/components/data-table/sticky-table-header-class'
import { useStockFilters } from './stock-filters-context'
import { StockToolbar } from './stock-toolbar'

const EMPTY: ProductStockRow[] = []
const num = (n: number) => n.toLocaleString('vi-VN')
const END = 'text-end tabular-nums'

const COLUMNS: { key: string; title: string; className?: string; cell: (r: ProductStockRow) => React.ReactNode }[] = [
  { key: 'code', title: 'Mã hàng', cell: (r) => <span className='font-mono text-xs'>{r.drugCode}</span> },
  { key: 'name', title: 'Tên hàng', cell: (r) => <span className='font-medium'>{r.drugName}</span> },
  { key: 'onHand', title: 'Tồn thực', className: END, cell: (r) => num(r.onHand) },
  { key: 'reserved', title: 'Đang giữ', className: END, cell: (r) => num(r.reserved) },
  { key: 'sellable', title: 'Bán được', className: END, cell: (r) => num(r.sellable) },
  { key: 'expiry', title: 'HSD gần nhất', cell: (r) => (r.nearestExpiry ? formatIsoDate(r.nearestExpiry) : '—') },
  {
    key: 'min',
    title: 'Ngưỡng',
    className: END,
    cell: (r) => (
      <span className='inline-flex items-center justify-end gap-2'>
        {r.isLow && <Badge variant='destructive'>Dưới ngưỡng</Badge>}
        {num(r.minStockLevel)}
      </span>
    ),
  },
]

// Chỉ để DataTablePagination đọc/ghi trang; ô hiển thị vẽ bằng COLUMNS ở trên.
const TABLE_COLUMNS: ColumnDef<ProductStockRow>[] = COLUMNS.map((c) => ({ id: c.key }))

/**
 * Tab "Theo hàng" (chỉ chế độ BE): tồn gộp theo (chi nhánh, hàng), phân trang + tìm kiếm phía server.
 * BE không hỗ trợ sort nên không có sort cột. Đổi chi nhánh/từ khoá → về trang 1.
 */
export function StockProductsTable() {
  const { filters } = useStockFilters()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const search = useDebouncedValue(filters.q.trim(), 300)
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 15 })

  // Đổi chi nhánh/từ khoá thì key mới + reset trang (theo cách "điều chỉnh state khi render").
  const [prevScope, setPrevScope] = useState({ branchId, search })
  if (prevScope.branchId !== branchId || prevScope.search !== search) {
    setPrevScope({ branchId, search })
    setPagination((p) => ({ ...p, pageIndex: 0 }))
  }

  const { data, isLoading, isError } = useProductStock({
    branchId,
    search,
    page: pagination.pageIndex + 1,
    pageSize: pagination.pageSize,
  })
  const pageCount = data ? Math.max(1, Math.ceil(data.total / pagination.pageSize)) : 1
  // Tổng giảm sau khi làm mới (vd. khoá lô) → kẹp trang, tránh trang vượt tổng với bảng trống.
  if (data && pagination.pageIndex >= pageCount) setPagination((p) => ({ ...p, pageIndex: pageCount - 1 }))

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: data?.items ?? EMPTY,
    columns: TABLE_COLUMNS,
    pageCount,
    manualPagination: true,
    state: { pagination },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
  })
  const items = data?.items ?? EMPTY

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
      <StockToolbar placeholder='Tìm mã, tên hàng' />
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>
        <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
          <TableHeader className={STICKY_TABLE_HEADER_CLASS}>
            <TableRow className='hover:bg-transparent'>
              {COLUMNS.map((c) => (
                <TableHead key={c.key} className={cn(STICKY_TABLE_HEAD_CELL_CLASS, c.className)}>{c.title}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading || !branchId ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={COLUMNS.length}><Skeleton className='h-8 w-full' /></TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={COLUMNS.length} className='text-destructive h-24 text-center'>
                  Không tải được tồn theo hàng
                </TableCell>
              </TableRow>
            ) : items.length ? (
              items.map((r) => (
                <TableRow key={`${r.branchId}-${r.drugId}`}>
                  {COLUMNS.map((c) => (
                    <TableCell key={c.key} className={cn('py-2.5', c.className)}>{c.cell(r)}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className='hover:bg-transparent'>
                <TableCell colSpan={COLUMNS.length} className='text-muted-foreground h-24 text-center'>
                  {search ? 'Không có hàng nào khớp từ khoá' : 'Chi nhánh này chưa có hàng nào có lô'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <DataTablePagination table={table} className='mt-auto' />
    </div>
  )
}
