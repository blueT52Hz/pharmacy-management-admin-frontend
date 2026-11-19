import { useState } from 'react'
import { useExpiringLots } from '@/api/hooks/use-reports'
import { isRealDomain } from '@/api/real-domains'
import { formatIsoDate, formatMoneyOrDash } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { ExpiryBadge } from '@/components/expiry-badge'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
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

const THRESHOLDS = [30, 60, 90] as const

/** Mock: lọc nhiều chi nhánh (`branchIds`). BE: một chi nhánh (`branchId`, undefined = toàn chuỗi), thêm cột trạng thái lô. */
export function ExpiringTab({
  branchIds,
  branchId,
}: {
  branchIds?: string[]
  branchId?: string
}) {
  const [days, setDays] = useState<number>(90)
  const isBe = isRealDomain('report-stock')
  const { data, isLoading, error } = useExpiringLots({ days, branchIds, branchId })
  const colCount = isBe ? 8 : 7

  const rows = data ?? []
  // null = không có quyền xem giá nhập (K8): không cộng, hiện "—".
  const hasValue = rows.some((r) => r.estimatedValue !== null)
  const totalValue = hasValue ? rows.reduce((s, r) => s + (r.estimatedValue ?? 0), 0) : null

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='text-muted-foreground text-sm'>Ngưỡng:</span>
        {THRESHOLDS.map((n) => (
          <Button
            key={n}
            size='sm'
            variant={days === n ? 'default' : 'outline'}
            onClick={() => setDays(n)}
          >
            {n} ngày
          </Button>
        ))}
      </div>

      <ReportQueryGate isLoading={isLoading} error={error}>
        {/* Con số để chủ nhà thuốc quyết định có đẩy hàng hay không. */}
        <p className='text-sm font-medium'>
          {rows.length} lô cận hạn, tổng giá trị {isBe ? 'theo giá nhập' : 'ước tính'} {formatMoneyOrDash(totalValue)}
        </p>
        <Card>
          <CardContent className='overflow-x-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chi nhánh</TableHead>
                  <TableHead>Thuốc</TableHead>
                  <TableHead>Số lô</TableHead>
                  <TableHead>HSD</TableHead>
                  <TableHead>Còn lại</TableHead>
                  <TableHead className='text-end'>Tồn</TableHead>
                  {isBe && <TableHead>Trạng thái</TableHead>}
                  <TableHead className='text-end'>
                    {isBe ? 'Giá trị theo giá nhập' : 'Giá trị ước tính'}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={colCount} className='h-24 text-center'>
                      Không có lô nào hết hạn trong {days} ngày tới
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow
                      key={r.batchId ?? `${r.branchId}-${r.drugId}-${r.lotNumber}`}
                      className={cn(r.daysLeft <= 0 && 'bg-destructive/10')}
                    >
                      <TableCell>{r.branchName}</TableCell>
                      <TableCell>{r.drugName}</TableCell>
                      <TableCell>{formatLotNumber(r.lotNumber)}</TableCell>
                      <TableCell>{formatIsoDate(r.expDate)}</TableCell>
                      <TableCell>
                        <ExpiryBadge expDate={r.expDate} />
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {r.qtyOnHand.toLocaleString('vi-VN')}
                      </TableCell>
                      {isBe && (
                        <TableCell>
                          {r.status ? <BatchStatusBadge status={r.status} /> : '—'}
                        </TableCell>
                      )}
                      <TableCell className='text-end tabular-nums'>
                        {formatMoneyOrDash(r.estimatedValue)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </ReportQueryGate>
    </div>
  )
}
