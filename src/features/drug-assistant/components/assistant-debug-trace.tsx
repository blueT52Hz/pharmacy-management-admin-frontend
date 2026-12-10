import { memo } from 'react'
import type { AssistantToolDebug } from '../api/assistant-contract'

/** Chuỗi JSON thì in thụt lề, còn lại in nguyên văn (model có thể sinh tham số hỏng). */
function pretty(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

/** `memo`: câu trả lời stream từng chữ thì không parse lại hàng chục nghìn ký tự mỗi lần. */
const DebugBlock = memo(function DebugBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className='text-muted-foreground'>{label}</p>
      <pre className='bg-background max-h-60 overflow-auto rounded border p-2 break-words whitespace-pre-wrap'>
        {pretty(text)}
      </pre>
    </div>
  )
})

/** Tham số và kết quả từng lời gọi công cụ. Chỉ super admin nhận dữ liệu này, nên người khác không thấy gì. */
export function AssistantDebugTrace({ entries }: { entries: AssistantToolDebug[] }) {
  if (!entries.length) return null
  return (
    <details className='bg-muted/60 mb-2 rounded-lg border p-2 text-xs'>
      <summary className='text-muted-foreground cursor-pointer font-medium'>
        Debug - {entries.length} lời gọi tool
      </summary>
      <ol className='mt-2 space-y-3'>
        {entries.map((entry, index) => (
          <li key={`${entry.callId}-${index}`} className='space-y-1'>
            <p className='font-medium'>
              {index + 1}. {entry.name}
              {entry.refused && <span className='text-destructive ms-2'>bị từ chối</span>}
              {entry.truncated && <span className='text-muted-foreground ms-2'>đã cắt</span>}
            </p>
            <DebugBlock label='Tham số' text={entry.arguments} />
            <DebugBlock label='Trả về' text={entry.result} />
          </li>
        ))}
      </ol>
    </details>
  )
}
