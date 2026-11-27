import { useState } from 'react'
import { toast } from 'sonner'
import type { StockTransferDetail } from '@/api/contract'
import { useReceiveTransfer } from '@/api/hooks/use-stock-transfers'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { getApiError } from '@/lib/get-api-error'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useTransferLineInfo } from './use-transfer-line-info'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  transfer: StockTransferDetail
}

type Entry = { qty: string; reason: string }

/** Số thực nhận của dòng: ô trống = nhận đủ số đã xuất (hiện mờ làm placeholder). */
const receivedQty = (sent: number, entry: Entry) => (entry.qty.trim() === '' ? sent : Number(entry.qty))

/** Lỗi của một dòng; null nếu hợp lệ. Cùng luật với domain receiveTransfer. */
function rowError(sent: number, entry: Entry): string | null {
  const qty = receivedQty(sent, entry)
  if (!Number.isInteger(qty) || qty < 0) return 'Số nhận phải là số nguyên không âm'
  if (qty > sent) return `Không thể nhận nhiều hơn số đã xuất (${sent.toLocaleString('vi-VN')})`
  if (qty !== sent && !entry.reason.trim()) return 'Nhận lệch thì phải nhập lý do'
  return null
}

/**
 * Nhận hàng: số thực nhận mặc định = số đã xuất (ô trống, số mờ); lý do chỉ bật khi lệch.
 * Dựng state từ transfer lúc mở — caller đặt key theo phiếu để dialog dựng lại.
 */
export function ReceiveTransferDialog({ open, onOpenChange, transfer }: Props) {
  const receive = useReceiveTransfer()
  const info = useTransferLineInfo()

  const initial = (): Record<string, Entry> =>
    Object.fromEntries(
      transfer.lines.map((l) => [l.id, { qty: '', reason: '' }])
    )
  const [entries, setEntries] = useState<Record<string, Entry>>(initial)

  const patch = (lineId: string, next: Partial<Entry>) =>
    setEntries((prev) => ({ ...prev, [lineId]: { ...prev[lineId], ...next } }))

  const errors = transfer.lines.map((l) => rowError(l.qtyInBase, entries[l.id]))
  const hasError = errors.some((e) => e !== null)

  // Tóm tắt lệch để người nhận không vô tình xác nhận mà không để ý.
  const shortLines = transfer.lines.filter((l) => {
    const qty = receivedQty(l.qtyInBase, entries[l.id])
    return Number.isInteger(qty) && qty >= 0 && qty < l.qtyInBase
  })
  const totalShort = shortLines.reduce(
    (sum, l) => sum + (l.qtyInBase - receivedQty(l.qtyInBase, entries[l.id])),
    0
  )

  const handleReceive = async () => {
    try {
      await receive.mutateAsync({
        id: transfer.id,
        input: {
          lines: transfer.lines.map((l) => {
            const e = entries[l.id]
            const qty = receivedQty(l.qtyInBase, e)
            return {
              lineId: l.id,
              qtyReceived: qty,
              varianceReason: qty !== l.qtyInBase ? e.reason.trim() : undefined,
            }
          }),
        },
      })
      toast.success(`Đã nhận hàng phiếu ${transfer.code}`)
      onOpenChange(false)
    } catch (error) {
      // Mock: VARIANCE_REASON_REQUIRED, RECEIVED_TOO_MUCH...; BE: 1506 sai phía, 1701 sai trạng thái, 400 thiếu lý do.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Nhận hàng phiếu {transfer.code}</DialogTitle>
          <DialogDescription>
            Nhập số thực nhận của từng dòng. Kho chỉ được cộng đúng số thực nhận;
            nhận lệch phải ghi lý do.
          </DialogDescription>
        </DialogHeader>

        <div className='flex justify-end'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => setEntries(initial())}
          >
            Nhận tất cả đúng số
          </Button>
        </div>

        <div className='max-h-[50vh] overflow-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead>HSD</TableHead>
                <TableHead className='text-end'>Đã xuất</TableHead>
                <TableHead className='w-32 text-end'>Thực nhận</TableHead>
                <TableHead className='min-w-56'>Lý do lệch</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfer.lines.map((l, i) => {
                const meta = info(l)
                const entry = entries[l.id]
                const variance = receivedQty(l.qtyInBase, entry) !== l.qtyInBase
                return (
                  <TableRow key={l.id} className='align-middle'>
                    <TableCell className='font-medium'>{meta.drugName}</TableCell>
                    <TableCell>{formatLotNumber(meta.lotNumber)}</TableCell>
                    <TableCell>
                      {meta.expDate && !isNoExpiry(meta.expDate) ? (
                        <div className='space-y-1'>
                          <div>{formatIsoDate(meta.expDate)}</div>
                          <ExpiryBadge expDate={meta.expDate} />
                        </div>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell className='text-end'>
                      {l.qtyInBase.toLocaleString('vi-VN')}
                    </TableCell>
                    <TableCell>
                      <Input
                        type='number'
                        min={0}
                        max={l.qtyInBase}
                        step={1}
                        placeholder={l.qtyInBase.toLocaleString('vi-VN')}
                        value={entry.qty}
                        className='text-end tabular-nums'
                        aria-invalid={!!errors[i]}
                        onChange={(e) => patch(l.id, { qty: e.target.value })}
                      />
                      {errors[i] && (
                        <p className='text-destructive mt-1 text-end text-xs'>{errors[i]}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder={variance ? 'Ví dụ: vỡ khi vận chuyển' : 'Không lệch'}
                        value={entry.reason}
                        disabled={!variance}
                        onChange={(e) => patch(l.id, { reason: e.target.value })}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>

        {shortLines.length > 0 && (
          <div className='rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300'>
            Có {shortLines.length} dòng nhận thiếu, tổng hụt{' '}
            {totalShort.toLocaleString('vi-VN')} đơn vị.
          </div>
        )}

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={receive.isPending}>
            Đóng
          </Button>
          <Button onClick={handleReceive} disabled={hasError || receive.isPending}>
            Xác nhận nhận hàng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
