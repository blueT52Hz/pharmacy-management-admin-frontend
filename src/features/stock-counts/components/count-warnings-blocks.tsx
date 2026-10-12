import type { CountCompletionWarning } from '@/api/contract'
import { formatLotNumber } from '@/lib/default-lot'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const BOX = 'rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm space-y-2'

/**
 * Hai cảnh báo trước khi chốt. Cảnh báo "tồn đã đổi" PHẢI kèm lời giải thích:
 * không nói thì người dùng thấy "tồn đã đổi" sẽ tưởng hệ thống sắp ghi sai
 * và không dám bấm hoàn tất.
 */
export function CountWarningsBlocks({ warnings }: { warnings: CountCompletionWarning }) {
  const { newLots, movedLots } = warnings
  if (newLots.length === 0 && movedLots.length === 0) return null

  return (
    <div className='space-y-3'>
      {newLots.length > 0 && (
        <div className={BOX}>
          <p className='font-medium'>
            Có {newLots.length} lô phát sinh sau khi tạo phiếu, chưa được kiểm
          </p>
          <ul className='list-disc ps-5'>
            {newLots.map((l) => (
              <li key={l.lotId}>
                {l.drugName} — lô {formatLotNumber(l.lotNumber)} (tồn {l.qtyOnHand.toLocaleString('vi-VN')})
              </li>
            ))}
          </ul>
          <p className='text-muted-foreground'>
            Các lô này không nằm trong phiếu nên sẽ không bị điều chỉnh. Cần kiểm riêng bằng phiếu khác.
          </p>
        </div>
      )}

      {movedLots.length > 0 && (
        <div className={BOX}>
          <p className='font-medium'>
            Có {movedLots.length} lô có phát sinh nhập/xuất trong lúc đang kiểm
          </p>
          <div className='max-h-40 overflow-auto'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thuốc</TableHead>
                  <TableHead>Số lô</TableHead>
                  <TableHead className='text-end'>Lúc tạo phiếu</TableHead>
                  <TableHead className='text-end'>Hiện tại</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movedLots.map((l) => (
                  <TableRow key={l.lotId}>
                    <TableCell>{l.drugName}</TableCell>
                    <TableCell>{formatLotNumber(l.lotNumber)}</TableCell>
                    <TableCell className='text-end'>
                      {l.systemQtyAtSnapshot.toLocaleString('vi-VN')}
                    </TableCell>
                    <TableCell className='text-end font-medium'>
                      {l.systemQtyNow.toLocaleString('vi-VN')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p>
            Điều chỉnh sẽ tính theo chênh lệch so với lúc tạo phiếu, nên các giao dịch phát sinh
            vẫn được giữ.
          </p>
        </div>
      )}
    </div>
  )
}
