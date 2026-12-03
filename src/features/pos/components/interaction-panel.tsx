import { ShieldAlert, TriangleAlert } from 'lucide-react'
import type { InteractionWarning } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import type { InteractionGate } from '../lib/use-interaction-gate'

type Props = {
  gate: InteractionGate
  canSell: boolean
  /** Mở hộp duyệt cho các cặp này, hoặc xác nhận kiểm tra thủ công. */
  onRequestApproval: (target: InteractionWarning[] | 'manual') => void
}

/** Khối tóm tắt tương tác ghim dưới giỏ; chi tiết nằm ở nhãn trên từng thuốc. Quyết định chặn nằm ở gate. */
export function InteractionPanel({ gate, canSell, onRequestApproval }: Props) {
  const { check, override, pending, realMode } = gate
  if (check.status === 'empty') return null

  if (check.status === 'checking') {
    return (
      <p className='text-muted-foreground flex shrink-0 items-center gap-2 text-sm'>
        <ShieldAlert className='size-4' /> Đang kiểm tra tương tác thuốc...
      </p>
    )
  }

  // API lỗi: KHÔNG im lặng bỏ qua, cũng KHÔNG chặn bán - dược sĩ tự xác nhận.
  if (check.status === 'failed') {
    return (
      <div className='shrink-0 space-y-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm'>
        <p className='flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300'>
          <TriangleAlert className='size-4' /> Không kiểm tra được tương tác thuốc
        </p>
        <p className='text-muted-foreground'>Hãy tự đối chiếu các thuốc trong giỏ trước khi bán.</p>
        {canSell && realMode && (
          override ? (
            <p className='font-medium text-emerald-700 dark:text-emerald-400'>
              Dược sĩ {override.approverName} đã xác nhận kiểm tra thủ công.
            </p>
          ) : (
            <Button type='button' variant='outline' size='sm' onClick={() => onRequestApproval('manual')}>
              Dược sĩ xác nhận đã kiểm tra thủ công
            </Button>
          )
        )}
        {canSell && !realMode && (
          <div className='flex items-center gap-2'>
            <Checkbox id='interaction-manual-check' checked={gate.manualConfirmed}
              onCheckedChange={(v) => gate.setManualConfirmed(v === true)} />
            <Label htmlFor='interaction-manual-check'>Dược sĩ đã kiểm tra thủ công</Label>
          </div>
        )}
      </div>
    )
  }

  const unchecked = check.unchecked.length > 0 && (
    <p className='text-muted-foreground text-xs'>
      {check.unchecked.length} thuốc chưa kiểm tra được đầy đủ (xem nhãn trên thuốc).
    </p>
  )

  if (check.majors.length === 0) {
    return (
      <div className='shrink-0 space-y-1'>
        <p className='text-muted-foreground text-sm'>
          {check.warnings.length === 0
            ? 'Không phát hiện tương tác theo CSDL tương tác.'
            : `${check.warnings.length} cảnh báo tương tác để lưu ý - bấm nhãn trên thuốc để xem.`}
        </p>
        {unchecked}
      </div>
    )
  }

  const approved = check.majors.length - pending.length
  return (
    <div className={cn('shrink-0 space-y-1 rounded-md border px-3 py-2 text-sm',
      pending.length > 0 ? 'border-destructive/50 bg-destructive/5' : 'border-emerald-600/50 bg-emerald-500/5')}>
      <div className='flex flex-wrap items-center gap-2'>
        <ShieldAlert className='size-4 shrink-0' />
        <span className='min-w-0 flex-1 font-medium'>
          {pending.length > 0
            ? `${pending.length} cặp tương tác nghiêm trọng chưa duyệt${approved > 0 ? `, ${approved} đã duyệt` : ''}`
            : `Đã duyệt ${approved} cặp tương tác nghiêm trọng - ${override?.approverName ?? (realMode ? '' : 'đã ghi đè')}`}
        </span>
        {canSell && pending.length > 0 && (
          <Button type='button' variant='destructive' size='sm' onClick={() => onRequestApproval(pending)}>
            {realMode ? 'Duyệt tất cả' : 'Ghi đè cảnh báo'}
          </Button>
        )}
        {canSell && !realMode && pending.length === 0 && (
          <Button type='button' variant='outline' size='sm' onClick={() => onRequestApproval(check.majors)}>
            Xem / sửa ghi đè
          </Button>
        )}
      </div>
      {unchecked}
    </div>
  )
}
