import type { LeafletTextEvaluation } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { LeafletMetricsPanel } from './leaflet-metrics-panel'

type Props = {
  rawText: string
  /** Kết quả "Đánh giá" của đúng nội dung đang gõ; null thì chỉ xem được bản máy đọc. */
  evaluation: Pick<LeafletTextEvaluation, 'metrics' | 'segments'> | null
  showDiff: boolean
  onShowDiffChange: (show: boolean) => void
}

/** Bản máy đọc đặt cạnh ô sửa; sau khi đánh giá có thêm chế độ xem chỉ số và phần khác biệt. */
export function LeafletMachineText({ rawText, evaluation, showDiff, onShowDiffChange }: Props) {
  const diff = showDiff ? evaluation : null
  return (
    <>
      <div className='flex h-13 shrink-0 items-center justify-between gap-2 border-b px-3'>
        <h3 className='truncate text-sm font-medium'>Bản máy đọc</h3>
        {evaluation && (
          <Button type='button' size='sm' variant='ghost' aria-pressed={showDiff} onClick={() => onShowDiffChange(!showDiff)}>
            {showDiff ? 'Xem bản gốc' : 'Xem khác biệt'}
          </Button>
        )}
      </div>
      <div className='bg-muted/20 min-h-0 flex-1'>
        {diff ? (
          <LeafletMetricsPanel {...diff} />
        ) : (
          <div
            tabIndex={0}
            role='region'
            aria-label='Nội dung máy đọc'
            className='focus-visible:ring-ring/50 h-full overflow-y-auto p-4 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-2 focus-visible:ring-inset'
          >
            {rawText || <span className='text-muted-foreground'>Máy không đọc được nội dung.</span>}
          </div>
        )}
      </div>
    </>
  )
}
