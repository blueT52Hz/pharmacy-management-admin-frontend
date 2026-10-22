import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useCompleteStockCount, useCountWarnings } from '@/api/hooks/use-stock-counts'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { BeMissingNote } from '@/components/be-missing'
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
  /** Phiếu ĐÃ LƯU — hoàn thành tính trên số đã lưu, caller lưu trước khi mở. */
  count: StockCountDetail
  /** Lỗi INVALID_STATUS (người khác đã hủy/hoàn thành) → caller tải lại phiếu. */
  onStale: () => void
}

/** Cân bằng kho: sinh điều chỉnh tồn theo chênh lệch, không sửa lại được. Chỉ manager/owner mở được. */
export function CompleteCountDialog({ open, onOpenChange, count, onStale }: Props) {
  const { data: warnings, isLoading } = useCountWarnings(count.id, open)
  const complete = useCompleteStockCount()
  const summary = summarizeCount(count.lines)
  const be = isRealDomain('stock-count')

  const handleConfirm = async () => {
    try {
      await complete.mutateAsync(count.id)
      toast.success(`Đã cân bằng kho phiếu ${count.code}`)
      onOpenChange(false)
    } catch (error) {
      // INCOMPLETE_COUNT, REASON_REQUIRED (kèm số lô), WOULD_GO_NEGATIVE, INVALID_STATUS.
      const err = getApiError(error)
      toast.error(err?.message ?? (error instanceof Error && error.message ? error.message : 'Đã có lỗi xảy ra!'))
      if (err?.code === 'INVALID_STATUS' || err?.code === 'INVALID_DOCUMENT_STATE') {
        onOpenChange(false)
        onStale()
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Hoàn thành phiếu {count.code}</DialogTitle>
          <DialogDescription>
            Cân bằng kho sẽ điều chỉnh tồn theo chênh lệch đã đếm và <strong>không thể sửa lại</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          <CountDiffSummary summary={summary} />
          {be ? (
            // BE chốt chênh lệch lúc lập phiếu, không có cảnh báo lô mới / lô đổi tồn.
            <div className='text-muted-foreground text-sm'>
              Cảnh báo lô mới / lô đổi tồn: <BeMissingNote className='inline' />
            </div>
          ) : (
            <>
              {isLoading && <p className='text-muted-foreground text-sm'>Đang kiểm tra phát sinh...</p>}
              {warnings && <CountWarningsBlocks warnings={warnings} />}
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          <Button
            className='bg-emerald-600 text-white hover:bg-emerald-700'
            onClick={handleConfirm}
            disabled={complete.isPending || isLoading}
          >
            Cân bằng kho
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
