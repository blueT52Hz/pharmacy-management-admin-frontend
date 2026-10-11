import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import {
  useCompleteStockCount,
  useCountWarnings,
  useStockCount,
} from '@/api/hooks/use-stock-counts'
import { getApiError } from '@/lib/get-api-error'
import { canCompleteCount } from '@/lib/stock-count-permissions'
import { useSession } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CountDiffSummary } from './count-diff-summary'
import { CountWarningsBlocks } from './count-warnings-blocks'
import { summarizeCount } from './stock-count-stats'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: StockCountDetail
}

/** Chốt phiếu: sinh adjustment, không sửa lại được. Chỉ manager/owner thấy nút. */
export function CompleteCountDialog({ open, onOpenChange, count }: Props) {
  const session = useSession()
  const { data: live } = useStockCount(count.id)
  const lines = (live ?? count).lines
  const { data: warnings, isLoading } = useCountWarnings(count.id, count.status)
  const complete = useCompleteStockCount()

  const summary = summarizeCount(lines)
  const uncounted = summary.total - summary.counted

  const handleConfirm = async () => {
    try {
      await complete.mutateAsync(count.id)
      toast.success(`Đã hoàn tất phiếu ${count.code}, tồn kho đã được điều chỉnh`)
      onOpenChange(false)
    } catch (error) {
      // INCOMPLETE_COUNT, REASON_REQUIRED (kèm số lô), WOULD_GO_NEGATIVE, INVALID_STATUS.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Hoàn tất kiểm kê {count.code}</DialogTitle>
          <DialogDescription>
            Hoàn tất sẽ sinh bút toán điều chỉnh tồn kho và <strong>không thể sửa lại</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          <CountDiffSummary summary={summary} />

          {uncounted > 0 && (
            <p className='text-destructive text-sm'>
              Còn {uncounted} dòng chưa nhập số đếm. Phải đếm hết mới hoàn tất được.
            </p>
          )}

          {isLoading && <p className='text-muted-foreground text-sm'>Đang kiểm tra phát sinh...</p>}
          {warnings && <CountWarningsBlocks warnings={warnings} />}
        </div>

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          {session && canCompleteCount(session, count) && (
            <Button onClick={handleConfirm} disabled={complete.isPending || isLoading}>
              Hoàn tất kiểm kê
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
