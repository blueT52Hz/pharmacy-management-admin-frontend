import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { ComposerMenuItem } from '../lib/composer-trigger'

export const COMPOSER_MENU_ID = 'assistant-composer-menu'
export const composerOptionId = (index: number) => `${COMPOSER_MENU_ID}-${index}`

interface Props {
  items: ComposerMenuItem[]
  active: number
  emptyText: string
  onHover: (index: number) => void
  onPick: (item: ComposerMenuItem) => void
}

/** Danh sách nổi phía trên ô nhập cho `@` và `/`. */
export function AssistantComposerMenu({ items, active, emptyText, onHover, onPick }: Props) {
  const activeRef = useRef<HTMLLIElement>(null)
  useEffect(() => activeRef.current?.scrollIntoView({ block: 'nearest' }), [active])

  return (
    <div className='bg-popover animate-in fade-in absolute inset-x-0 bottom-full z-50 mb-1 max-h-64 overflow-y-auto rounded-lg border p-1 shadow-lg duration-150'>
      {items.length === 0 ? (
        <p className='text-muted-foreground px-2 py-2 text-xs'>{emptyText}</p>
      ) : (
        <ul id={COMPOSER_MENU_ID} role='listbox'>
          {items.map((item, i) => (
            <li key={item.key} id={composerOptionId(i)} ref={i === active ? activeRef : undefined}
              role='option' aria-selected={i === active}
              onMouseEnter={() => onHover(i)}
              // mousedown + preventDefault: bấm chọn không làm ô nhập mất focus.
              onMouseDown={(e) => {
                e.preventDefault()
                onPick(item)
              }}>
              {item.group !== items[i - 1]?.group && (
                <p role='presentation' className='text-muted-foreground px-2 pt-1.5 pb-0.5 text-xs font-medium'>
                  {item.group}
                </p>
              )}
              <div className={cn('flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm', i === active && 'bg-accent')}>
                <span className='min-w-0 flex-1 truncate'>{item.label}</span>
                {item.hint && <span className='text-muted-foreground shrink-0 text-xs'>{item.hint}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
