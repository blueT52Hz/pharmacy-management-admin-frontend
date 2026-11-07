import { useState } from 'react'
import { ChevronDown, FileText } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { AssistantSource } from '../api/assistant-contract'

function SourceItem({ index, source }: { index: number; source: AssistantSource }) {
  const [expanded, setExpanded] = useState(false)
  // Metadata do pipeline quyết định (NDC, NSX, số đăng ký…) — hiện nguyên, bỏ ô trống.
  const meta = Object.entries(source.metadata).filter(([, v]) => v !== null && v !== '')

  return (
    <li className='bg-muted/40 rounded-md border p-2'>
      <div className='flex items-start gap-2'>
        <span className='bg-primary/10 text-primary mt-0.5 rounded px-1 text-[10px] font-semibold'>{index}</span>
        <div className='min-w-0 flex-1'>
          <p className='text-xs font-medium'>
            {source.title}
            {source.section && <span className='text-muted-foreground font-normal'> · {source.section}</span>}
          </p>
          {meta.length > 0 && (
            <p className='text-muted-foreground mt-0.5 text-[11px]'>
              {meta.map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}
            </p>
          )}
        </div>
        {source.score !== null && (
          <span className='text-muted-foreground shrink-0 text-[10px] tabular-nums' title='Độ tương đồng'>
            {source.score.toFixed(2)}
          </span>
        )}
      </div>
      {source.snippet && (
        <button
          type='button'
          onClick={() => setExpanded((v) => !v)}
          className='text-muted-foreground hover:text-foreground mt-1.5 block w-full text-start text-[11px] whitespace-pre-line'
          title={expanded ? 'Thu gọn' : 'Xem đầy đủ đoạn trích'}
        >
          <span className={expanded ? '' : 'line-clamp-3'}>{source.snippet}</span>
        </button>
      )}
    </li>
  )
}

/** Nguồn trích dẫn dưới câu trả lời, mặc định thu gọn để không lấn phần trả lời. */
export function AssistantSourceList({ sources }: { sources: AssistantSource[] }) {
  if (!sources.length) return null
  return (
    <Collapsible className='mt-2'>
      <CollapsibleTrigger className='text-muted-foreground hover:text-foreground group flex items-center gap-1 text-xs'>
        <FileText className='size-3.5' />
        Nguồn tham khảo ({sources.length})
        <ChevronDown className='size-3.5 transition-transform group-data-[state=open]:rotate-180' />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className='mt-2 space-y-1.5'>
          {sources.map((source, i) => (
            <SourceItem key={source.id} index={i + 1} source={source} />
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  )
}
