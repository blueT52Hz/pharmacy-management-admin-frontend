import { useState } from 'react'
import { useProductStock } from '@/api/hooks/use-stock-batches'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatIsoDate } from '@/lib/format-display'
import { useBranchStore } from '@/stores/branch-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

const PAGE_SIZE = 20

/**
 * Tab "Theo hàng" (chỉ chế độ BE): tồn gộp theo (chi nhánh, hàng), phân trang + tìm kiếm phía server.
 * BE không hỗ trợ sort nên không có sort cột. Đổi chi nhánh/từ khoá → về trang 1.
 */
export function StockProductsTable() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const [input, setInput] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebouncedValue(input.trim(), 300)

  // Đổi chi nhánh/từ khoá thì key mới + reset trang (theo cách "điều chỉnh state khi render").
  const [prevScope, setPrevScope] = useState({ branchId, search })
  if (prevScope.branchId !== branchId || prevScope.search !== search) {
    setPrevScope({ branchId, search })
    setPage(1)
  }

  const { data, isLoading, isError } = useProductStock({ branchId, search, page, pageSize: PAGE_SIZE })
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  // Tổng giảm sau khi làm mới (vd. khoá lô) → kẹp trang, tránh "Trang 3/2" với bảng trống.
  if (data && page > totalPages) setPage(totalPages)

  return (
    <div className='space-y-3'>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder='Tìm mã, tên hàng...'
        className='h-9 w-full sm:w-72'
      />
      {isLoading ? (
        <Skeleton className='h-40 w-full' />
      ) : isError ? (
        <p className='text-destructive p-2 text-sm'>Không tải được tồn theo hàng</p>
      ) : (
        <>
          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Tên hàng</TableHead>
                  <TableHead className='text-end'>Tồn thực</TableHead>
                  <TableHead className='text-end'>Đang giữ</TableHead>
                  <TableHead className='text-end'>Bán được</TableHead>
                  <TableHead>HSD gần nhất</TableHead>
                  <TableHead className='text-end'>Ngưỡng</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data && data.items.length > 0 ? (
                  data.items.map((r) => (
                    <TableRow key={`${r.branchId}-${r.drugId}`}>
                      <TableCell className='font-mono text-xs'>{r.drugCode}</TableCell>
                      <TableCell className='font-medium'>{r.drugName}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.onHand.toLocaleString('vi-VN')}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.reserved.toLocaleString('vi-VN')}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.sellable.toLocaleString('vi-VN')}</TableCell>
                      <TableCell>{r.nearestExpiry ? formatIsoDate(r.nearestExpiry) : '—'}</TableCell>
                      <TableCell className='text-end tabular-nums'>{r.minStockLevel.toLocaleString('vi-VN')}</TableCell>
                      <TableCell>
                        {r.isLow && <Badge variant='destructive'>Dưới ngưỡng</Badge>}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className='text-muted-foreground h-20 text-center'>
                      Không có hàng nào
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className='flex items-center justify-between text-sm'>
            <span className='text-muted-foreground'>
              {data?.total ?? 0} hàng · Trang {page}/{totalPages}
            </span>
            <div className='flex gap-2'>
              <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Trước
              </Button>
              <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Sau
              </Button>
            </div>
          </div>
        </>
      )}
      <p className='text-muted-foreground text-xs'>Chỉ gồm hàng đã từng có lô tại chi nhánh.</p>
    </div>
  )
}
