import type { LeafletTextEvaluation } from '@/api/contract'

const percent = (value: number) => `${(value * 100).toFixed(1)}%`

/** So bản đang sửa với bản raw: CER, WER, độ giống và các đoạn thêm / xoá. */
export function LeafletMetricsPanel({ metrics, segments }: Pick<LeafletTextEvaluation, 'metrics' | 'segments'>) {
  const items = [
    ['Độ giống', percent(metrics.similarity)],
    ['Lỗi ký tự (CER)', percent(metrics.cer)],
    ['Lỗi từ (WER)', percent(metrics.wer)],
  ]
  return (
    <section className='flex h-full flex-col gap-3 p-4' aria-label='Đánh giá so với bản raw'>
      <dl className='grid grid-cols-3 gap-2'>
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className='text-muted-foreground text-xs'>{label}</dt>
            <dd className='text-lg font-semibold tabular-nums'>{value}</dd>
          </div>
        ))}
      </dl>
      <p className='text-muted-foreground text-xs'>
        Xanh là phần bạn thêm, đỏ gạch ngang là phần đã xoá so với bản máy đọc.
      </p>
      <div className='bg-muted/40 min-h-0 flex-1 overflow-y-auto rounded-md p-3 text-sm leading-relaxed break-words whitespace-pre-wrap'>
        {segments.map((segment, i) =>
          segment.op === 'insert' ? (
            <ins key={i} className='bg-emerald-500/20 no-underline'>{segment.text}</ins>
          ) : segment.op === 'delete' ? (
            <del key={i} className='bg-destructive/15 text-destructive'>{segment.text}</del>
          ) : (
            <span key={i}>{segment.text}</span>
          ),
        )}
      </div>
    </section>
  )
}
