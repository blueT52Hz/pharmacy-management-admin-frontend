import type { InTransitRow } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { ExpiryBadge } from '@/components/expiry-badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  direction: 'incoming' | 'outgoing'
  /** Đã lọc theo hướng. */
  rows: InTransitRow[]
}

/** Chi tiết hàng đang đi đường kèm mã phiếu, để thủ kho biết sắp nhận/đã xuất gì. */
export function InTransitDialog({ open, onOpenChange, direction, rows }: Props) {
  const { data: branches } = useBranches()
  const name = (id: string) => branches?.find((b) => b.id === id)?.name ?? id
  const incoming = direction === 'incoming'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{incoming ? 'Hàng đang chuyển đến' : 'Hàng đang chuyển đi'}</DialogTitle>
          <DialogDescription>
            {incoming
              ? 'Đã trừ khỏi kho gửi, chưa cộng vào kho này. Sẽ vào tồn khi bạn xác nhận nhận hàng.'
              : 'Đã trừ khỏi kho này, chi nhánh nhận chưa xác nhận. Không tính vào tồn của chi nhánh nào.'}
          </DialogDescription>
        </DialogHeader>
        <div className='max-h-[60vh] overflow-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã phiếu</TableHead>
                <TableHead>{incoming ? 'Từ chi nhánh' : 'Đến chi nhánh'}</TableHead>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead>HSD</TableHead>
                <TableHead className='text-end'>Số lượng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='text-muted-foreground h-16 text-center'>
                    Không có hàng nào đang đi đường
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r, i) => (
                  <TableRow key={`${r.transferId}-${r.lotNumber}-${i}`}>
                    <TableCell className='font-mono text-sm'>{r.transferCode}</TableCell>
                    <TableCell>{name(incoming ? r.fromBranchId : r.toBranchId)}</TableCell>
                    <TableCell className='font-medium'>{r.drugName}</TableCell>
                    <TableCell>{formatLotNumber(r.lotNumber)}</TableCell>
                    <TableCell>
                      <div className='space-y-1'>
                        <div>{formatIsoDate(r.expDate)}</div>
                        <ExpiryBadge expDate={r.expDate} />
                      </div>
                    </TableCell>
                    <TableCell className='text-end'>
                      {r.qtyInBase.toLocaleString('vi-VN')}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
