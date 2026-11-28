import { toast } from 'sonner'
import type { StockTransferDetail } from '@/api/contract'
import { useReceiveTransfer } from '@/api/hooks/use-stock-transfers'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber, isNoExpiry } from '@/lib/default-lot'
import { getApiError } from '@/lib/get-api-error'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { useTransferLineInfo } from './use-transfer-line-info'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  transfer: StockTransferDetail
}

/**
 * Nhận hàng chế độ BE: BE chỉ nhận ĐỦ cả phiếu (không body) nên bảng chỉ đọc số lượng.
 * Nhận thiếu / lý do lệch chỉ có ở bản mock (`receive-transfer-dialog.tsx`).
 */
export function ReceiveTransferFullDialog({ open, onOpenChange, transfer }: Props) {
  const receive = useReceiveTransfer()
  const info = useTransferLineInfo()

  const handleReceive = async () => {
    try {
      await receive.mutateAsync({ id: transfer.id })
      toast.success(`Đã nhận hàng phiếu ${transfer.code}`)
      onOpenChange(false)
    } catch (error) {
      // Sai chi nhánh nhận (1506), sai trạng thái (1708)... hiện nguyên message BE.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Nhận hàng phiếu {transfer.code}</DialogTitle>
          <DialogDescription>
            Xác nhận đã nhận đủ hàng; kho nhận được cộng đúng số lượng đã gửi.
          </DialogDescription>
        </DialogHeader>

        <div className='max-h-[50vh] overflow-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead>HSD</TableHead>
                <TableHead className='text-end'>Số lượng nhận</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfer.lines.map((l) => {
                const meta = info(l)
                return (
                  <TableRow key={l.id}>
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
                    <TableCell className='text-end'>{l.qtyInBase.toLocaleString('vi-VN')}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>

        <p className='text-muted-foreground text-xs'>
          Hệ thống chỉ hỗ trợ nhận đủ cả phiếu; thiếu hàng thì bên gửi huỷ phiếu (hàng hoàn về kho gửi).
        </p>

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={receive.isPending}>
            Đóng
          </Button>
          <Button onClick={handleReceive} disabled={receive.isPending}>
            Xác nhận nhận đủ hàng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
