import { useRef } from 'react'
import { ArrowUp, AtSign, Pill, Square, SquareSlash, UserRound, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AssistantMention } from '../api/assistant-contract'
import { useAssistantChatStore } from '../lib/assistant-chat-store'
import { ASSISTANT_COMPOSER_ID } from '../lib/focus-assistant-composer'
import { useComposerMenu } from '../lib/use-composer-menu'
import type { ComposerMode } from '../lib/use-mention-items'
import { AssistantComposerMenu, COMPOSER_MENU_ID, composerOptionId } from './assistant-composer-menu'

/** Khớp giới hạn `question` ở BE (AssistantChatRequest). */
const QUESTION_MAX_CHARS = 2000

const TOOL_BUTTONS = [
  { char: '@', label: 'Nhắc đến', Icon: AtSign },
  { char: '/', label: 'Công cụ', Icon: SquareSlash },
] as const

const MODE_TEXT: Record<ComposerMode, { mention: string; empty: string; emptyQuery: string }> = {
  mock: {
    mention: 'Nhắc đến thuốc trong giỏ hoặc khách hàng',
    empty: 'Giỏ chưa có thuốc. Gõ tên hoặc SĐT để tìm khách hàng.',
    emptyQuery: 'Không tìm thấy thuốc trong giỏ hay khách hàng phù hợp',
  },
  real: {
    mention: 'Nhắc đến thuốc hoặc khách của hoá đơn',
    empty: 'Giỏ chưa có thuốc. Gõ tên thuốc để tìm.',
    emptyQuery: 'Không tìm thấy thuốc phù hợp',
  },
}

interface Props {
  busy: boolean
  /** `real`: `@` thuốc, `@` khách của hoá đơn và các lệnh trợ lý thật hiểu. */
  mode: ComposerMode
  onAsk: (question: string, mentions: AssistantMention[]) => void
  onStop: () => void
  /** Chưa gửi được (cuộc đang mở chưa tải xong); vẫn gõ được. */
  disabled?: boolean
}

/**
 * Khung nhập câu hỏi, nút gửi nằm bên trong: Enter gửi, Shift+Enter xuống dòng; đang trả lời thì thành nút Dừng.
 * Gõ `@` để nhắc đến thuốc (bản mẫu: cả khách hàng), `/` để gọi công cụ.
 */
export function AssistantComposer({ busy, mode, onAsk, onStop, disabled = false }: Props) {
  const text = useAssistantChatStore((s) => s.draft)
  const setText = useAssistantChatStore((s) => s.setDraft)
  const mentions = useAssistantChatStore((s) => s.mentions)
  const clearMentions = useAssistantChatStore((s) => s.clearMentions)
  const activeCustomer = useAssistantChatStore((s) => s.activeCustomer)
  const clearActiveCustomer = useAssistantChatStore((s) => s.clearActiveCustomer)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const menu = useComposerMenu(inputRef, mode)
  // Chỉ tính những mục còn nằm trong chữ (người dùng có thể đã xoá tay).
  const used = mentions.filter((m) => text.includes(`@${m.label}`))
  const placeholder = mode === 'mock' ? 'Hỏi hoặc tìm thuốc...' : 'Hỏi về thuốc, gõ @ hoặc /...'

  const submit = () => {
    if (busy || disabled || !text.trim()) return
    onAsk(text, used)
    setText('')
    clearMentions()
    inputRef.current?.focus()
  }

  const removeMention = (mention: AssistantMention) => {
    setText(text.split(`@${mention.label} `).join('').split(`@${mention.label}`).join(''))
    inputRef.current?.focus()
  }

  /** Nút `@` / `/` dưới ô nhập: chèn ký tự tại con trỏ để mở đúng danh sách như khi gõ tay. */
  const insertTrigger = (char: '@' | '/') => {
    const el = inputRef.current
    if (!el) return
    const before = text.slice(0, el.selectionStart)
    const head = `${before}${before && !/\s$/.test(before) ? ' ' : ''}${char}`
    const next = head + text.slice(el.selectionEnd)
    setText(next)
    el.focus()
    requestAnimationFrame(() => {
      el.setSelectionRange(head.length, head.length)
      menu.sync(next, head.length)
    })
  }

  return (
    <form
      className='border-input focus-within:border-foreground/25 bg-background relative rounded-3xl border p-2.5 shadow-[0_2px_14px_-6px_rgb(15_23_42/0.18)] transition-[border-color,box-shadow] duration-200 focus-within:shadow-[0_6px_24px_-8px_rgb(15_23_42/0.22)]'
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {menu.open && (
        <AssistantComposerMenu items={menu.items} active={menu.active} onHover={menu.setActive} onPick={menu.pick}
          emptyText={menu.trigger?.query ? MODE_TEXT[mode].emptyQuery : MODE_TEXT[mode].empty} />
      )}
      {mode === 'real' && activeCustomer && (
        <div className='flex flex-wrap gap-1.5 px-1 pb-1.5'>
          <Badge variant='outline' className='gap-1 rounded-full py-1 ps-2.5 pe-2'>
            <UserRound className='size-3' />
            Đang xem hồ sơ: {activeCustomer.code}
            <button type='button' aria-label='Bỏ khách đang xem' className='hover:text-destructive'
              onClick={clearActiveCustomer}>
              <X className='size-3' />
            </button>
          </Badge>
        </div>
      )}
      {used.length > 0 && (
        <div className='flex flex-wrap gap-1.5 px-1 pb-1.5'>
          {used.map((m) => {
            const Icon = m.type === 'drug' ? Pill : UserRound
            return (
              <Badge key={`${m.type}-${m.id}`} variant='secondary' className='gap-1 rounded-full py-1 ps-2.5 pe-2'>
                <Icon className='size-3' />
                {m.label}
                <button type='button' aria-label={`Bỏ nhắc đến ${m.label}`} className='hover:text-destructive'
                  onClick={() => removeMention(m)}>
                  <X className='size-3' />
                </button>
              </Badge>
            )
          })}
        </div>
      )}
      <textarea
        id={ASSISTANT_COMPOSER_ID}
        ref={inputRef}
        autoFocus
        rows={1}
        maxLength={QUESTION_MAX_CHARS}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          menu.sync(e.target.value, e.target.selectionStart)
        }}
        onSelect={(e) => menu.sync(e.currentTarget.value, e.currentTarget.selectionStart)}
        onFocus={() => menu.setFocused(true)}
        onBlur={() => menu.setFocused(false)}
        onKeyDown={(e) => {
          if (menu.onKeyDown(e)) return
          // isComposing: đang gõ dấu tiếng Việt bằng bộ gõ IME, Enter lúc đó là chốt chữ chứ không phải gửi.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder={placeholder}
        aria-label='Hỏi hoặc tìm thuốc'
        aria-controls={menu.open ? COMPOSER_MENU_ID : undefined}
        aria-activedescendant={menu.open && menu.items.length ? composerOptionId(menu.active) : undefined}
        className='placeholder:text-muted-foreground field-sizing-content block max-h-40 min-h-10 w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-6 outline-none'
      />
      <div className='flex items-center gap-1'>
        {TOOL_BUTTONS.map(({ char, label, Icon }) => {
          const hint = char === '@' ? MODE_TEXT[mode].mention : 'Gọi công cụ'
          return (
            <Button key={char} type='button' variant='ghost' size='sm' title={hint} aria-label={hint}
              className='text-muted-foreground hover:text-foreground h-9 gap-1.5 rounded-full px-3 text-xs font-medium active:scale-95'
              // Giữ con trỏ trong ô nhập, nếu không danh sách đóng ngay khi bấm.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertTrigger(char)}>
              <Icon className='size-4' />
              {label}
            </Button>
          )
        })}
        {busy ? (
          <Button type='button' size='icon' className='bg-foreground text-background hover:bg-foreground/85 ms-auto size-9 rounded-full active:scale-95'
            onClick={onStop} aria-label='Dừng trả lời' title='Dừng'>
            <Square className='size-3 fill-current' />
          </Button>
        ) : (
          <Button type='submit' size='icon'
            className='disabled:bg-muted disabled:text-muted-foreground ms-auto size-9 rounded-full transition-all active:scale-95 disabled:opacity-100'
            disabled={disabled || !text.trim()} aria-label='Gửi câu hỏi' title='Gửi (Enter)'>
            <ArrowUp className='size-4.5' />
          </Button>
        )}
      </div>
    </form>
  )
}
