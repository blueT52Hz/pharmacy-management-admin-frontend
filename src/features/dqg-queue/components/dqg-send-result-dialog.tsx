import type { DqgSkippedItem } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type SendSummary = { sent: number; skipped: DqgSkippedItem[] }

/** Tổng kết gửi hàng loạt: số phiếu đã gửi và từng phiếu bị bỏ qua kèm lý do. */
export function DqgSendResultDialog({
  summary,
  onClose,
}: {
  summary?: SendSummary
  onClose: () => void
}) {
  return (
    <Dialog open={!!summary} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>Kết quả gửi phiếu</DialogTitle>
          <DialogDescription>
            Đã gửi {summary?.sent ?? 0} phiếu, bỏ qua {summary?.skipped.length ?? 0} phiếu.
            Kết quả cuối cùng lấy bằng nút Kiểm tra.
          </DialogDescription>
        </DialogHeader>
        {summary && summary.skipped.length > 0 && (
          <ul className='max-h-80 space-y-2 overflow-y-auto text-sm'>
            {summary.skipped.map((s) => (
              <li key={s.id} className='rounded-md border p-2'>
                <span className='font-medium'>{s.docCode}</span>
                <span className='text-muted-foreground'>: {s.reason}</span>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button onClick={onClose}>Đóng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
