import { Button } from '@/components/ui/button'
import { SheetClose, SheetFooter } from '@/components/ui/sheet'
import type { CountSummary } from './stock-count-stats'

type Props = {
  summary: CountSummary
  dirtyCount: number
  missingReason: number
  saving: boolean
  canComplete: boolean
  onSave: () => void
  onComplete: () => void
}

/** Thanh dưới cố định: tiến độ đếm + Lưu (từng phần) + Hoàn tất (chỉ quản lý/chủ). */
export function CountEntryFooter({
  summary,
  dirtyCount,
  missingReason,
  saving,
  canComplete,
  onSave,
  onComplete,
}: Props) {
  return (
    <SheetFooter className='gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between'>
      <div className='text-sm'>
        <div>
          Đã đếm {summary.counted}/{summary.total} dòng · {summary.diffLines} dòng lệch
        </div>
        {(dirtyCount > 0 || missingReason > 0) && (
          <div className='text-muted-foreground text-xs'>
            {dirtyCount > 0 && `${dirtyCount} dòng chưa lưu`}
            {dirtyCount > 0 && missingReason > 0 && ' · '}
            {missingReason > 0 && `${missingReason} dòng lệch còn thiếu lý do`}
          </div>
        )}
      </div>
      <div className='flex gap-2'>
        <SheetClose asChild>
          <Button variant='outline'>Đóng</Button>
        </SheetClose>
        <Button
          variant={canComplete ? 'secondary' : 'default'}
          onClick={onSave}
          disabled={saving || dirtyCount === 0}
        >
          Lưu
        </Button>
        {canComplete && (
          <Button onClick={onComplete} disabled={saving}>
            Hoàn tất
          </Button>
        )}
      </div>
    </SheetFooter>
  )
}
