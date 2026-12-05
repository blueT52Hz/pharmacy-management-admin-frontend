import { type ColumnDef } from '@tanstack/react-table'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { MAX_STOCK_DEFAULT, type BranchStockBreakdown, type DrugListItem } from '@/api/contract'
import { formatMoneyOrDash } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { formatQty, formatStockoutDate } from './branch-stock-format'

/**
 * Nút ▸ mở dòng con theo chi nhánh — chỉ thêm vào bảng ở chế độ Toàn chuỗi (cách (b)). Bấm nút không mở dòng chi tiết.
 */
export const branchExpandColumn: ColumnDef<DrugListItem> = {
  id: 'branchExpand',
  header: () => <span className='sr-only'>Chi tiết chi nhánh</span>,
  cell: ({ row }) => {
    const count = row.original.branchStock?.branches?.length ?? 0
    if (!count) return null
    const open = row.getIsExpanded()
    const Icon = open ? ChevronDown : ChevronRight
    return (
      <button
        type='button'
        aria-expanded={open}
        aria-label={`${open ? 'Ẩn' : 'Xem'} tồn ${count} chi nhánh của ${row.original.name}`}
        className='text-muted-foreground hover:text-foreground flex items-center'
        onClick={(e) => {
          e.stopPropagation()
          row.toggleExpanded()
        }}
      >
        <Icon className='size-4' />
      </button>
    )
  },
  enableSorting: false,
  enableHiding: false,
  meta: { label: 'Chi tiết chi nhánh', className: 'w-6 pe-0' },
}

const limitText = (b: BranchStockBreakdown) =>
  `${formatQty(b.minStock)} - ${b.maxStock === null || b.maxStock === MAX_STOCK_DEFAULT ? '∞' : formatQty(b.maxStock)}`

/**
 * Dòng con ▸: số liệu từng chi nhánh có lô của hàng (BE trả sẵn trong `branches`, không gọi thêm).
 * Giá theo đơn vị gốc; không được xem giá thì bỏ 2 cột giá (BE cũng trả null).
 */
export function BranchStockBreakdownTable({ branches, seeCost }: { branches: BranchStockBreakdown[]; seeCost: boolean }) {
  return (
    <div className='border-l-primary border-l-2 py-1 ps-10 pe-4' onClick={(e) => e.stopPropagation()}>
      <Table className='w-auto text-xs' aria-label='Tồn theo chi nhánh'>
        <TableHeader>
          <TableRow className='hover:bg-transparent'>
            <TableHead className='h-7'>Chi nhánh</TableHead>
            <TableHead className='h-7 text-end'>Tồn</TableHead>
            <TableHead className='h-7 text-end'>Bán được</TableHead>
            {seeCost && <TableHead className='h-7 text-end'>Giá vốn</TableHead>}
            {seeCost && <TableHead className='h-7 text-end'>Giá nhập cuối</TableHead>}
            <TableHead className='h-7'>Dự kiến hết</TableHead>
            <TableHead className='h-7'>Định mức</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {branches.map((b) => (
            <TableRow key={b.branchId} className='hover:bg-transparent'>
              <TableCell className='py-1'>
                <span className='font-mono'>{b.branchCode}</span> - {b.branchName}
              </TableCell>
              <TableCell className={cn('py-1 text-end tabular-nums', b.qtyOnHand < b.minStock && 'text-destructive font-medium')}>
                {formatQty(b.qtyOnHand)}
              </TableCell>
              <TableCell className='py-1 text-end tabular-nums'>{formatQty(b.sellable)}</TableCell>
              {seeCost && <TableCell className='py-1 text-end tabular-nums'>{formatMoneyOrDash(b.avgCost)}</TableCell>}
              {seeCost && <TableCell className='py-1 text-end tabular-nums'>{formatMoneyOrDash(b.lastPurchaseCost)}</TableCell>}
              <TableCell className='py-1 tabular-nums'>
                {b.qtyOnHand <= 0
                  ? <span className='text-destructive'>Đã hết</span>
                  : b.stockoutDate ? formatStockoutDate(b.stockoutDate) : '-'}
              </TableCell>
              <TableCell className='py-1 tabular-nums'>{limitText(b)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
