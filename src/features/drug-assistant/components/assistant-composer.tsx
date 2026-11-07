import { useRef, useState } from 'react'
import { Send, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

/** Khớp giới hạn `question` ở BE (AssistantChatRequest). */
const QUESTION_MAX_CHARS = 2000

interface Props {
  busy: boolean
  onAsk: (question: string) => void
  onStop: () => void
}

/** Ô nhập câu hỏi: Enter gửi, Shift+Enter xuống dòng; đang trả lời thì nút gửi thành nút Dừng. */
export function AssistantComposer({ busy, onAsk, onStop }: Props) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const submit = () => {
    if (busy || !text.trim()) return
    onAsk(text)
    setText('')
    inputRef.current?.focus()
  }

  return (
    <form
      className='flex items-end gap-2'
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Textarea
        ref={inputRef}
        autoFocus
        rows={2}
        maxLength={QUESTION_MAX_CHARS}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // isComposing: đang gõ dấu tiếng Việt bằng bộ gõ IME, Enter lúc đó là chốt chữ chứ không phải gửi.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder='Hỏi về liều dùng, chống chỉ định, tác dụng phụ...'
        className='max-h-40 min-h-[2.75rem] resize-none'
      />
      {busy ? (
        <Button type='button' size='icon' variant='outline' onClick={onStop} aria-label='Dừng trả lời' title='Dừng'>
          <Square className='size-4 fill-current' />
        </Button>
      ) : (
        <Button type='submit' size='icon' disabled={!text.trim()} aria-label='Gửi câu hỏi' title='Gửi (Enter)'>
          <Send className='size-4' />
        </Button>
      )}
    </form>
  )
}
