import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Branch } from '@/api/contract'
import { LOW_STOCK_PAGE_SIZE, useLowStockReport } from '@/api/hooks/use-stock-reports'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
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
  // Trang gắn với chi nhánh: đổi chi nhánh → về trang 1 (không cần effect).
  const [paged, setPaged] = useState({ branchId, page: 1 })
  const page = paged.branchId === branchId ? paged.page : 1
  const setPage = (next: (p: number) => number) => setPaged({ branchId, page: next(page) })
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
                        {r.nearestExpiry ? formatIsoDate(r.nearestExpiry) : '-'}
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

/**
 * Toàn chuỗi: hàng dưới ngưỡng chia theo từng chi nhánh (ngưỡng tồn là của riêng từng chi nhánh, BE tính cho MỘT chi
 * nhánh). Mỗi chi nhánh một mục thu gọn được; chỉ mục đang mở mới gọi API (nội dung đóng không render).
 */
export function LowStockByBranch({ branches }: { branches: readonly Pick<Branch, 'id' | 'name'>[] }) {
  // null = chưa bấm gì → mở sẵn chi nhánh đầu (danh sách chi nhánh có thể tải sau lần render đầu).
  const [picked, setPicked] = useState<string[] | null>(null)
  const open = picked ?? (branches[0] ? [branches[0].id] : [])
  const toggle = (id: string, next: boolean) =>
    setPicked(next ? [...open, id] : open.filter((x) => x !== id))

  return (
    <div className='space-y-3'>
      <p className='text-muted-foreground text-sm'>
        Toàn chuỗi: hàng dưới ngưỡng tính riêng từng chi nhánh (ngưỡng tồn của chi nhánh). Mở từng chi nhánh để xem,
        hoặc chọn một chi nhánh ở góc phải.
      </p>
      {branches.map((b) => (
        <Collapsible key={b.id} open={open.includes(b.id)} onOpenChange={(v) => toggle(b.id, v)}>
          <Card className='gap-0 py-0'>
            <CollapsibleTrigger className='hover:bg-muted/50 flex w-full items-center gap-2 px-4 py-3 text-start font-medium'>
              <ChevronRight
                className={cn('size-4 shrink-0 transition-transform', open.includes(b.id) && 'rotate-90')}
              />
              {b.name}
            </CollapsibleTrigger>
            <CollapsibleContent className='border-t p-3'>
              <LowStockTab branchId={b.id} />
            </CollapsibleContent>
          </Card>
        </Collapsible>
      ))}
    </div>
  )
}
