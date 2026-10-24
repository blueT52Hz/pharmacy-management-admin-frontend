import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { BATCH_STATUS_LABELS, type BatchStatus } from '@/api/contract'
import { useSetBatchStatus } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import { getApiError } from '@/lib/get-api-error'
import { useCanAccessAllBranches } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'

/** Lô BE cần cho thao tác khoá/thu hồi. `batchId` = id lô BE (theo chi nhánh). */
export type BatchActionTarget = {
  batchId: string
  drugId: string
  drugName: string
  lotNumber: string
  status: BatchStatus
}

export const REASON_MAX = 1000
const STATUS_ORDER: BatchStatus[] = ['QUARANTINE', 'RECALLED', 'AVAILABLE']

/**
 * Lỗi mutation khoá/thu hồi: mutation đã tắt toast toàn cục nên tự toast nguyên câu BE (1002/1600/1712…).
 * 1006 (xung đột — lô vừa bị đổi bởi người khác) thì tải lại tồn để dòng hiện đúng trạng thái.
 */
export function useReportBatchError() {
  const qc = useQueryClient()
  return (error: unknown) => {
    const apiError = getApiError(error)
    toast.error(apiError?.message ?? (error instanceof Error ? error.message : 'Không đổi được trạng thái lô'))
    if (apiError?.code === 'CONFLICT') {
      void qc.invalidateQueries({ queryKey: ['stock'] })
      void qc.invalidateQueries({ queryKey: ['drug-detail'] })
    }
  }
}

type Props = {
  target: BatchActionTarget
  /** Trạng thái đích gợi ý sẵn (từ menu dòng). */
  initialStatus: BatchStatus
  onOpenChange: (open: boolean) => void
}

/** Đổi trạng thái 1 lô: Cách ly / Thu hồi / Mở khoá. Lý do bắt buộc khi khoá hoặc thu hồi (≤1000 ký tự). */
export function BatchStatusDialog({ target: lot, initialStatus, onOpenChange }: Props) {
  const current = lot.status
  const isAdminScope = useCanAccessAllBranches()
  const mutation = useSetBatchStatus()
  const reportError = useReportBatchError()
  const [target, setTarget] = useState<BatchStatus>(initialStatus)
  const [reason, setReason] = useState('')

  const needReason = target !== 'AVAILABLE'
  const trimmed = reason.trim()
  const reasonError = needReason && !trimmed ? 'Cần nhập lý do khi khoá hoặc thu hồi lô' : null
  // Người phạm vi chi nhánh không gỡ/hạ được lô đang thu hồi (BE trả 1712) — báo trước cho đỡ thử sai.
  const lockedByRecall = current === 'RECALLED' && !isAdminScope

  const submit = () => {
    if (reasonError || lockedByRecall) return
    mutation.mutate(
      {
        id: lot.batchId,
        status: target,
        reason: needReason ? trimmed : undefined,
        productId: lot.drugId,
        batchNumber: lot.lotNumber,
      },
      {
        onSuccess: () => {
          toast.success(`Đã chuyển lô ${formatLotNumber(lot.lotNumber)} sang "${BATCH_STATUS_LABELS[target]}"`)
          onOpenChange(false)
        },
        onError: (error) => {
          reportError(error)
          // 1006: lô vừa bị đổi bởi người khác → đóng dialog, tránh thao tác trên trạng thái cũ.
          if (getApiError(error)?.code === 'CONFLICT') onOpenChange(false)
        },
      }
    )
  }

  return (
    <Dialog open onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Đổi trạng thái lô</DialogTitle>
          <DialogDescription>
            {lot.drugName} — lô {formatLotNumber(lot.lotNumber)}. Hiện tại: {BATCH_STATUS_LABELS[current]}.
            Lô bị cách ly/thu hồi không bán được.
          </DialogDescription>
        </DialogHeader>

        <RadioGroup value={target} onValueChange={(v) => setTarget(v as BatchStatus)}>
          {STATUS_ORDER.filter((s) => s !== current).map((s) => (
            <div key={s} className='flex items-center gap-2'>
              <RadioGroupItem value={s} id={`batch-status-${s}`} disabled={lockedByRecall} />
              <Label htmlFor={`batch-status-${s}`}>
                {s === 'AVAILABLE' ? 'Mở khoá (Khả dụng)' : BATCH_STATUS_LABELS[s]}
              </Label>
            </div>
          ))}
        </RadioGroup>
        {lockedByRecall && (
          <p className='text-destructive text-sm' title='Chỉ ADMIN gỡ/hạ thu hồi'>
            Chỉ ADMIN gỡ hoặc hạ mức lô đang thu hồi.
          </p>
        )}

        {needReason && (
          <div className='space-y-1.5'>
            <Label htmlFor='batch-status-reason'>Lý do *</Label>
            <Textarea
              id='batch-status-reason'
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder='VD: Quyết định thu hồi số …/QĐ-QLD'
            />
            <div className='text-muted-foreground flex justify-between text-xs'>
              <span className={reasonError && reason ? 'text-destructive' : ''}>{reasonError ?? ''}</span>
              <span>{reason.length}/{REASON_MAX}</span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button
            variant={target === 'RECALLED' ? 'destructive' : 'default'}
            onClick={submit}
            disabled={mutation.isPending || !!reasonError || lockedByRecall}
          >
            {mutation.isPending ? 'Đang lưu…' : 'Xác nhận'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
