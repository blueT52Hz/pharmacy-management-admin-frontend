import { useState, type KeyboardEvent, type RefObject } from 'react'
import { containsVi } from '@/lib/text'
import { REAL_MODE_COMMANDS } from '../api/assistant-contract'
import { useAssistantChatStore } from './assistant-chat-store'
import { COMPOSER_COMMANDS } from './composer-commands'
import { applyMenuItem, findTrigger, type ComposerMenuItem } from './composer-trigger'
import { useMentionItems, type ComposerMode } from './use-mention-items'

function commandItems(query: string, mode: ComposerMode): ComposerMenuItem[] {
  const available = COMPOSER_COMMANDS.filter(
    (c) => mode === 'mock' || REAL_MODE_COMMANDS.some((name) => name === c.name)
  )
  return available.filter((c) => !query || containsVi(`${c.name} ${c.label}`, query)).map((c) => ({
    key: `command-${c.name}`,
    group: 'Công cụ',
    label: c.usage,
    hint: c.label,
    insert: `/${c.name}`,
  }))
}

/** Điều khiển danh sách `@` / `/` của ô nhập; con trỏ vẫn nằm trong `textarea`. */
export function useComposerMenu(inputRef: RefObject<HTMLTextAreaElement | null>, mode: ComposerMode) {
  const text = useAssistantChatStore((s) => s.draft)
  const setText = useAssistantChatStore((s) => s.setDraft)
  const mentions = useAssistantChatStore((s) => s.mentions)
  const addMention = useAssistantChatStore((s) => s.addMention)
  const [caret, setCaret] = useState(text.length)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const [highlight, setHighlight] = useState({ key: '', index: 0 })

  const trigger = focused ? findTrigger(text, caret, mentions) : null
  const mentionItems = useMentionItems(trigger?.kind === '@' ? trigger.query : null, mode)
  const items = trigger?.kind === '/' ? commandItems(trigger.query, mode) : mentionItems
  const anchor = trigger ? `${trigger.kind}${trigger.start}` : null
  const open =
    !!trigger && dismissed !== anchor && (items.length > 0 || (trigger.kind === '@' && !trigger.query.includes(' ')))
  // Đổi chữ đang lọc thì chọn lại từ dòng đầu.
  const listKey = `${anchor}:${trigger?.query}`
  const active = highlight.key === listKey ? Math.min(highlight.index, Math.max(items.length - 1, 0)) : 0
  const setActive = (index: number) => setHighlight({ key: listKey, index })

  const sync = (value: string, position: number) => {
    setCaret(position)
    if (!findTrigger(value, position, mentions)) setDismissed(null)
  }

  const pick = (item: ComposerMenuItem) => {
    if (!trigger) return
    const next = applyMenuItem(text, caret, trigger, item)
    if (item.mention) addMention(item.mention)
    setText(next.text)
    setCaret(next.caret)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(next.caret, next.caret)
    })
  }

  /** true = phím đã dùng cho danh sách, ô nhập không xử lý tiếp. */
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!open || e.nativeEvent.isComposing) return false
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setDismissed(anchor)
      return true
    }
    if (!items.length) return false
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)
      return true
    }
    if ((e.key !== 'Enter' && e.key !== 'Tab') || e.shiftKey) return false
    // Đã gõ đủ tên lệnh thì Enter là gửi.
    if (e.key === 'Enter' && trigger?.kind === '/' && items[active].insert === `/${trigger.query}`) return false
    e.preventDefault()
    pick(items[active])
    return true
  }

  return { open, items, active, trigger, setActive, pick, onKeyDown, sync, setFocused }
}
