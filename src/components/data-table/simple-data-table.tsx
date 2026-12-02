import { flexRender, type Table as TanstackTable } from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TableLoadError } from '@/components/table-load-error'
import { FIXED_TABLE_FRAME_CLASS, STICKY_TABLE_HEADER_CLASS } from './fixed-table-layout-classes'
import { DataTablePagination } from './pagination'

type Props<TData> = {
  table: TanstackTable<TData>
  columnCount: number
  isLoading: boolean
  emptyText: string
  toolbar: React.ReactNode
  /** Class thêm cho từng dòng, ví dụ tô nền dòng đã hết hạn. */
  rowClassName?: (row: TData) => string | undefined
  /** F9: lỗi tải (truy vấn) — có thì hiện "Không tải được … · Thử lại" thay cho `emptyText`. */
  error?: unknown
  onRetry?: () => void
  /** Tên dữ liệu trong câu báo lỗi, vd "danh sách chi nhánh". */
  errorWhat?: string
  /** Bật khi trang dùng `<Main fixed>`: bảng chiếm phần còn lại, chỉ thân bảng cuộn. */
  scrollBody?: boolean
}

/** Khung bảng + phân trang client dùng chung cho các danh mục nhỏ (nhà cung cấp, khách hàng, nhóm thuốc). */
export function SimpleDataTable<TData>({
  table,
  columnCount,
  isLoading,
  emptyText,
  toolbar,
  rowClassName,
  error,
  onRetry,
  errorWhat = 'dữ liệu',
  scrollBody = false,
}: Props<TData>) {
  const rows = table.getRowModel().rows
  return (
    <div
      className={cn(
        'max-sm:has-[div[role="toolbar"]]:mb-16',
        'flex flex-1 flex-col gap-4',
        scrollBody && 'min-h-0'
      )}
    >
      {toolbar}
      <div className={scrollBody ? FIXED_TABLE_FRAME_CLASS : 'overflow-hidden rounded-md border'}>
        <Table className='min-w-xl' containerClassName={scrollBody ? 'h-full overflow-auto' : undefined}>
          <TableHeader className={scrollBody ? STICKY_TABLE_HEADER_CLASS : undefined}>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={cn(
                      header.column.columnDef.meta?.className,
                      header.column.columnDef.meta?.thClassName
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`}>
                  <TableCell colSpan={columnCount}>
                    <Skeleton className='h-8 w-full' />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id} className={rowClassName?.(row.original)}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        cell.column.columnDef.meta?.className,
                        cell.column.columnDef.meta?.tdClassName
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columnCount} className='h-24 text-center whitespace-normal'>
                  {error ? <TableLoadError what={errorWhat} error={error} onRetry={onRetry} /> : emptyText}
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
