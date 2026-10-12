import { useState } from 'react'
import type { StockCountDetail } from '@/api/contract'
import { useStockCount } from '@/api/hooks/use-stock-counts'
import { useTransferLineInfo } from '@/features/stock-transfers/components/use-transfer-line-info'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { useAuthStore } from '@/stores/auth-store'
import { Checkbox } from '@/components/ui/checkbox'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { CountDiffSummary } from './count-diff-summary'
import { diffClass, formatDiff, lineDiff, summarizeCount } from './stock-count-stats'
import { StockCountStatusBadge } from './stock-count-status-badge'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: StockCountDetail
}

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

/** Kết quả phiếu đã hoàn tất: ai đếm, ai chốt, lúc nào, các dòng kèm lệch và lý do. */
export function CountResultDialog({ open, onOpenChange, count }: Props) {
  const user = useAuthStore((s) => s.auth.user)
  const { data: live } = useStockCount(count.id)
  const detail = live ?? count
  const info = useTransferLineInfo()
  const [onlyDiff, setOnlyDiff] = useState(false)

  // Chưa có endpoint danh sách người dùng: chỉ biết tên người đang đăng nhập.
  const who = (id?: string) =>
    !id ? '—' : user?.id === id ? user.fullName : `Nhân viên ${id}`

  const rows = detail.lines.filter((l) => !onlyDiff || (lineDiff(l) ?? 0) !== 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader className='text-start'>
          <DialogTitle className='flex items-center gap-2'>
            Phiếu {detail.code}
            <StockCountStatusBadge status={detail.status} />
          </DialogTitle>
          <DialogDescription>
            Ngày kiểm {formatIsoDate(detail.countDate)}
            {detail.note ? ` · ${detail.note}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-3 text-sm sm:grid-cols-3'>
          <div>
            <div className='text-muted-foreground'>Người đếm (lập phiếu)</div>
            <div className='font-medium'>{who(detail.createdBy)}</div>
          </div>
          <div>
            <div className='text-muted-foreground'>Người chốt</div>
            <div className='font-medium'>{who(detail.completedBy)}</div>
          </div>
          <div>
            <div className='text-muted-foreground'>Thời điểm chốt</div>
            <div className='font-medium'>
              {detail.completedAt ? formatDateTime(detail.completedAt) : '—'}
            </div>
          </div>
        </div>

        <CountDiffSummary summary={summarizeCount(detail.lines)} />

        <Label className='flex items-center gap-2 font-normal'>
          <Checkbox checked={onlyDiff} onCheckedChange={(v) => setOnlyDiff(v === true)} />
          Chỉ hiện dòng lệch
        </Label>

        <div className='max-h-[40vh] overflow-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead className='text-end'>Tồn hệ thống</TableHead>
                <TableHead className='text-end'>Số đếm</TableHead>
                <TableHead className='text-end'>Lệch</TableHead>
                <TableHead>Lý do</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => {
                const meta = info(l)
                const diff = lineDiff(l)
                return (
                  <TableRow key={l.id}>
                    <TableCell className='font-medium'>{meta.drugName}</TableCell>
                    <TableCell>{formatLotNumber(meta.lotNumber)}</TableCell>
                    <TableCell className='text-end'>{l.systemQty.toLocaleString('vi-VN')}</TableCell>
                    <TableCell className='text-end'>
                      {l.countedQty === null ? '—' : l.countedQty.toLocaleString('vi-VN')}
                    </TableCell>
                    <TableCell className={`text-end ${diffClass(diff)}`}>{formatDiff(diff)}</TableCell>
                    <TableCell>{l.reason || '—'}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          {rows.length === 0 && (
            <p className='text-muted-foreground py-6 text-center text-sm'>Không có dòng nào</p>
          )}
        </div>

        <DqgStatusBlock docType='stock_taking' docId={detail.id} />
      </DialogContent>
    </Dialog>
  )
}
