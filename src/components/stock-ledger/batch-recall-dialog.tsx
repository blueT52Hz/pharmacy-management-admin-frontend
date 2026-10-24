import { useState } from 'react'
import { toast } from 'sonner'
import { useRecallBatch } from '@/api/hooks/use-stock-batches'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { REASON_MAX, useReportBatchError, type BatchActionTarget } from './batch-status-dialog'

type Level = 'RECALLED' | 'QUARANTINE'

/**
 * Thu hồi/cách ly theo số lô: áp mọi lô cùng (thuốc, số lô) trong phạm vi vai trò. Chỉ nâng mức —
 * lô đã ở mức này hoặc cao hơn thì BE bỏ qua (affected = 0).
 */
export function BatchRecallDialog({
  target,
  onOpenChange,
}: {
  target: Pick<BatchActionTarget, 'drugId' | 'drugName' | 'lotNumber'>
  onOpenChange: (open: boolean) => void
}) {
  const isAdminScope = useCanAccessAllBranches()
  const mutation = useRecallBatch()
  const reportError = useReportBatchError()
  const [level, setLevel] = useState<Level>('RECALLED')
  const [reason, setReason] = useState('')
  const trimmed = reason.trim()

  const submit = () => {
    if (!trimmed) return
    mutation.mutate(
      { productId: target.drugId, batchNumber: target.lotNumber, status: level, reason: trimmed },
      {
        onSuccess: ({ affected }) => {
          if (affected > 0) toast.success(`Đã khoá ${affected} lô`)
          else toast.info('Các lô đã ở mức này hoặc cao hơn')
          onOpenChange(false)
        },
        onError: (error) => {
          reportError(error)
          if (getApiError(error)?.code === 'CONFLICT') onOpenChange(false)
        },
      }
    )
  }

  return (
    <Dialog open onOpenChange={(v) => !mutation.isPending && onOpenChange(v)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Thu hồi theo số lô</DialogTitle>
          <DialogDescription>
            {isAdminScope
              ? 'Áp cho mọi chi nhánh có lô này.'
              : 'Áp cho chi nhánh của bạn.'}
          </DialogDescription>
        </DialogHeader>

        <div className='grid grid-cols-2 gap-3'>
          <div className='space-y-1.5'>
            <Label>Thuốc</Label>
            <Input value={target.drugName} readOnly disabled />
          </div>
          <div className='space-y-1.5'>
            <Label>Số lô</Label>
            <Input value={formatLotNumber(target.lotNumber)} readOnly disabled className='font-mono' />
          </div>
        </div>

        <RadioGroup value={level} onValueChange={(v) => setLevel(v as Level)}>
          <div className='flex items-center gap-2'>
            <RadioGroupItem value='RECALLED' id='recall-level-recalled' />
            <Label htmlFor='recall-level-recalled'>Thu hồi (mặc định)</Label>
          </div>
          <div className='flex items-center gap-2'>
            <RadioGroupItem value='QUARANTINE' id='recall-level-quarantine' />
            <Label htmlFor='recall-level-quarantine'>Cách ly</Label>
          </div>
        </RadioGroup>

        <div className='space-y-1.5'>
          <Label htmlFor='recall-reason'>Lý do *</Label>
          <Textarea
            id='recall-reason'
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder='VD: Quyết định thu hồi số …/QĐ-QLD'
          />
          <div className='text-muted-foreground flex justify-between text-xs'>
            <span>{trimmed ? '' : 'Cần nhập lý do'}</span>
            <span>{reason.length}/{REASON_MAX}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Huỷ
          </Button>
          <Button
            variant={level === 'RECALLED' ? 'destructive' : 'default'}
            onClick={submit}
            disabled={mutation.isPending || !trimmed}
          >
            {mutation.isPending ? 'Đang xử lý…' : 'Xác nhận'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
