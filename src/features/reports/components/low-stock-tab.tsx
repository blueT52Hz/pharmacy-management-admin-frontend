import { useEffect, useState } from 'react'
import { LOW_STOCK_PAGE_SIZE, useLowStockReport } from '@/api/hooks/use-stock-reports'
import { formatIsoDate } from '@/lib/format-display'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReportQueryGate } from './report-query-gate'

/** Thuốc dưới ngưỡng tồn của 1 chi nhánh (BE bắt buộc branchId; không có tổng nên phân trang Trước/Sau). */
export function LowStockTab({ branchId }: { branchId?: string }) {
  const [page, setPage] = useState(1)
  // Đổi chi nhánh → về trang 1.
  useEffect(() => setPage(1), [branchId])
  const { data, isLoading, error } = useLowStockReport({ branchId, page })

  if (!branchId) {
    return (
      <Card>
        <CardContent className='text-muted-foreground flex h-40 items-center justify-center text-sm'>
          Chọn một chi nhánh để xem hàng dưới ngưỡng
        </CardContent>
      </Card>
    )
  }

  const rows = data?.rows ?? []
  return (
    <div className='space-y-4'>
      <ReportQueryGate isLoading={isLoading} error={error}>
        <Card>
          <CardContent className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Tên thuốc</TableHead>
                  <TableHead className='text-end'>Tồn thực</TableHead>
                  <TableHead className='text-end'>Đang giữ</TableHead>
                  <TableHead className='text-end'>Bán được</TableHead>
                  <TableHead>HSD gần nhất</TableHead>
                  <TableHead className='text-end'>Ngưỡng</TableHead>
                  <TableHead className='text-end'>Thiếu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='h-24 text-center'>
                      Không có thuốc nào dưới ngưỡng
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.drugId}>
                      <TableCell>{r.drugCode}</TableCell>
                      <TableCell>{r.drugName}</TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {r.onHand === 0 ? (
                          <Badge variant='outline'>Chưa có hàng</Badge>
                        ) : (
                          r.onHand.toLocaleString('vi-VN')
                        )}
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {r.reserved.toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {r.sellable.toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell>
                        {r.nearestExpiry ? formatIsoDate(r.nearestExpiry) : '—'}
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {r.minStockLevel.toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell className='text-destructive text-end font-medium tabular-nums'>
                        {r.shortage.toLocaleString('vi-VN')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <div className='flex items-center justify-between gap-2'>
          <p className='text-muted-foreground text-xs'>
            Bán được = tồn khả dụng còn hạn. Ngưỡng theo chi nhánh, không có thì ngưỡng chung của thuốc.
            Mỗi trang {LOW_STOCK_PAGE_SIZE} dòng.
          </p>
          <div className='flex items-center gap-2'>
            <Button
              size='sm'
              variant='outline'
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Trước
            </Button>
            <span className='text-sm'>Trang {page}</span>
            <Button
              size='sm'
              variant='outline'
              disabled={!data?.hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau
            </Button>
          </div>
        </div>
      </ReportQueryGate>
    </div>
  )
}
