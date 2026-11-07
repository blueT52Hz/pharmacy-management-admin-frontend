import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AssistantSource } from '../api/assistant-contract'

const CITE_PREFIX = '#cite-'

/**
 * `[1]`, `[1, 2]` trong câu trả lời → link `#cite-n` để component `a` vẽ thành nhãn nguồn.
 * Bỏ qua `[x](url)` (link markdown thật) nhờ lookahead `(?!\()`.
 */
function linkCitations(text: string): string {
  return text.replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g, (_, nums: string) =>
    nums
      .split(',')
      .map((n) => `[${n.trim()}](${CITE_PREFIX}${n.trim()})`)
      .join('')
  )
}

function CitationBadge({ index, source }: { index: number; source?: AssistantSource }) {
  const badge = (
    <span className='bg-primary/10 text-primary mx-0.5 inline-flex h-4 min-w-4 cursor-default items-center justify-center rounded px-1 align-text-top text-[10px] font-semibold'>
      {index}
    </span>
  )
  if (!source) return badge
  return (
    <Tooltip>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
      <TooltipContent className='max-w-xs'>
        {source.title}
        {source.section && ` · ${source.section}`}
      </TooltipContent>
    </Tooltip>
  )
}

/** Câu trả lời dạng markdown (LLM hay trả gạch đầu dòng, in đậm, bảng) kèm nhãn trích nguồn. */
export function AssistantAnswerMarkdown({ text, sources }: { text: string; sources: AssistantSource[] }) {
  const components: Components = {
    a: ({ href, children }) => {
      if (href?.startsWith(CITE_PREFIX)) {
        const index = Number(href.slice(CITE_PREFIX.length))
        return <CitationBadge index={index} source={sources[index - 1]} />
      }
      return (
        <a href={href} target='_blank' rel='noreferrer' className='text-primary underline'>
          {children}
        </a>
      )
    },
  }

  return (
    <div className='space-y-2 break-words [&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:ps-5 [&_strong]:font-semibold [&_table]:w-full [&_table]:text-xs [&_td]:border [&_td]:px-1.5 [&_td]:py-1 [&_th]:border [&_th]:px-1.5 [&_th]:py-1 [&_ul]:list-disc [&_ul]:ps-5'>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {linkCitations(text)}
      </Markdown>
    </div>
  )
}
