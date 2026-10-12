import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { CategoryNode } from '@/lib/category-tree'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { useCategoryTreeState } from './use-category-tree-state'

type Props = {
  nodes: CategoryNode[]
  search?: string
  mode: 'checkbox' | 'actions'
  selected?: string[]
  onSelectedChange?: (ids: string[]) => void
  renderCount?: (n: CategoryNode) => ReactNode
  renderActions?: (n: CategoryNode) => ReactNode
}

/** Cây nhóm hàng thụt lề theo cấp. Dùng ở panel lọc (checkbox) và màn Nhóm hàng (actions). */
export function CategoryTreeList({
  nodes,
  search = '',
  mode,
  selected = [],
  onSelectedChange,
  renderCount,
  renderActions,
}: Props) {
  const { visible, isOpen, toggle } = useCategoryTreeState(nodes, search)
  if (visible.length === 0) {
    return <p className='text-muted-foreground px-2 py-4 text-sm'>Không có nhóm nào</p>
  }
  return (
    <ul className='space-y-0.5'>
      {visible.map((n) => (
        <li
          key={n.id}
          className='hover:bg-muted/60 flex items-center gap-1 rounded-md py-1 pe-1'
          style={{ paddingInlineStart: `${n.depth * 16 + 4}px` }}
        >
          <button
            type='button'
            aria-label={isOpen(n.id) ? 'Thu gọn' : 'Mở rộng'}
            className={cn('size-5 shrink-0', n.children.length === 0 && 'invisible')}
            onClick={() => toggle(n.id)}
          >
            <ChevronRight className={cn('size-4 transition-transform', isOpen(n.id) && 'rotate-90')} />
          </button>
          {mode === 'checkbox' && (
            <Checkbox
              checked={selected.includes(n.id)}
              onCheckedChange={(v) =>
                onSelectedChange?.(v ? [...selected, n.id] : selected.filter((id) => id !== n.id))
              }
              aria-label={n.name}
            />
          )}
          <span className='min-w-0 flex-1 truncate text-sm'>{n.name}</span>
          {renderCount?.(n)}
          {renderActions?.(n)}
        </li>
      ))}
    </ul>
  )
}
