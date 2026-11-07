import { useMemo } from 'react'
import { useBranches } from '@/api/hooks/use-branches'
import {
  RECONCILE_STATUS_LABELS, RECONCILE_TRIGGER_LABELS, isDailyMismatch, useReconcileRun, type ReconcileMismatch,
  type ReconcileStatus,
} from '@/api/hooks/use-reconcile-runs'
import { formatIsoDate, formatMoney } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const TABLE_LABELS: Record<string, string> = {
  sales_daily: 'Doanh thu theo ngày',
}
const tableLabel = (t: string) => TABLE_LABELS[t] ?? `Tổng hợp sản phẩm (${t})`

const signed = (n: number, fmt: (x: number) => string) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : fmt(0))
const qty = (n: number) => n.toLocaleString('vi-VN')

function Diff({ stored, expected, money }: { stored: number; expected: number; money?: boolean }) {
  const f = money ? formatMoney : qty
  const d = expected - stored
  return (
    <div className='tabular-nums'>
      <span className='text-muted-foreground line-through'>{f(stored)}</span> → <span>{f(expected)}</span>
      {d !== 0 && <span className={cn('ms-1 text-xs', d > 0 ? 'text-emerald-600' : 'text-destructive')}>({signed(d, f)})</span>}
    </div>
  )
}

/** Chi tiết một lần đối soát (`GET /reports/reconcile-runs/:id`): bảng chỗ lệch (tối đa 100), tách theo loại bảng. */
export function ReconcileRunDetailDialog({ runId, onClose, actorName }: {
  runId?: string
  onClose: () => void
  actorName: (id?: string | null) => string
}) {
  const { data: run, isLoading, error } = useReconcileRun(runId)
  const { data: branches = [] } = useBranches()
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches])
  const mismatches: ReconcileMismatch[] = run?.mismatches ?? []
  const daily = mismatches.filter(isDailyMismatch)
  const products = mismatches.filter((m) => !isDailyMismatch(m)) as Exclude<ReconcileMismatch, (typeof daily)[number]>[]

  return (
    <Dialog open={!!runId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Chi tiết lần đối soát</DialogTitle>
          <DialogDescription>
            {run
              ? `${RECONCILE_TRIGGER_LABELS[run.trigger] ?? run.trigger}${run.trigger === 'MANUAL' ? ` · ${actorName(run.actorId)}` : ''} · ${formatIsoDate(run.fromDate)} – ${formatIsoDate(run.toDate)} · ${RECONCILE_STATUS_LABELS[run.status as ReconcileStatus] ?? run.status}`
              : 'Đang tải…'}
          </DialogDescription>
        </DialogHeader>

        {isLoading && <Skeleton className='h-40 w-full' />}
        {!!error && <p className='text-destructive text-sm'>{getApiError(error)?.message ?? 'Không tải được chi tiết.'}</p>}
        {run?.errorMessage && <p className='text-destructive text-sm'>Lỗi: {run.errorMessage}</p>}

        {run && !isLoading && (
          mismatches.length === 0 ? (
            <p className='text-muted-foreground text-sm'>Không có chỗ lệch nào.</p>
          ) : (
            <div className='space-y-5'>
              <p className='text-sm'>
                Phát hiện <strong>{run.mismatchCount}</strong> chỗ lệch và đã tự sửa
                {run.mismatchCount > mismatches.length ? ` (hiện ${mismatches.length} chỗ đầu)` : ''}. Số gạch ngang là
                sổ tổng hợp trước khi sửa, số sau mũi tên là số đúng tính lại từ hoá đơn.
              </p>

              {daily.length > 0 && (
                <div className='space-y-2'>
                  <h4 className='text-sm font-medium'>{tableLabel('sales_daily')}</h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ngày</TableHead>
                        <TableHead>Chi nhánh</TableHead>
                        <TableHead>Kênh</TableHead>
                        <TableHead>Số hoá đơn</TableHead>
                        <TableHead>Doanh thu</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {daily.map((m, i) => (
                        <TableRow key={i}>
                          <TableCell className='whitespace-nowrap'>{formatIsoDate(m.date)}</TableCell>
                          <TableCell>{m.branchId ? (branchName.get(m.branchId) ?? m.branchId.slice(0, 8)) : '—'}</TableCell>
                          <TableCell>{m.channel ?? '—'}</TableCell>
                          <TableCell><Diff stored={m.stored.orderCount} expected={m.expected.orderCount} /></TableCell>
                          <TableCell><Diff stored={m.stored.revenue} expected={m.expected.revenue} money /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {products.length > 0 && (
                <div className='space-y-2'>
                  <h4 className='text-sm font-medium'>Tổng hợp theo sản phẩm</h4>
                  <p className='text-muted-foreground text-xs'>Chênh = số đúng − sổ tổng hợp.</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ngày</TableHead>
                        <TableHead>Bảng</TableHead>
                        <TableHead className='text-end'>Số dòng lệch</TableHead>
                        <TableHead className='text-end'>Chênh SL (đv cơ bản)</TableHead>
                        <TableHead className='text-end'>Chênh doanh thu</TableHead>
                        <TableHead className='text-end'>Chênh giá vốn</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {products.map((m, i) => (
                        <TableRow key={i}>
                          <TableCell className='whitespace-nowrap'>{formatIsoDate(m.date)}</TableCell>
                          <TableCell className='text-muted-foreground text-xs'>{m.table}</TableCell>
                          <TableCell className='text-end tabular-nums'>{qty(m.rowCount)}</TableCell>
                          <TableCell className='text-end tabular-nums'>{signed(m.qtyBaseDiff, qty)}</TableCell>
                          <TableCell className='text-end tabular-nums'>{signed(m.revenueDiff, formatMoney)}</TableCell>
                          <TableCell className='text-end tabular-nums'>{signed(m.cogsAmountDiff, formatMoney)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )
        )}
      </DialogContent>
    </Dialog>
  )
}
