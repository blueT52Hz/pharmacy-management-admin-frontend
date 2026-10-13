import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Tiêu đề cột bấm để sắp xếp; `sort` là giá trị trên URL ('code', '-usedAt'…). */
export function DocSortHeader<K extends string>({ title, field, sort, onSort }: {
  title: string
  field: K
  sort: string
  onSort: (key: K) => void
}) {
  const active = sort === field || sort === `-${field}`
  const Icon = !active ? ArrowUpDown : sort.startsWith('-') ? ArrowDown : ArrowUp
  return (
    <button
      type='button'
      className={cn('hover:text-foreground inline-flex items-center gap-1', active && 'text-foreground')}
      onClick={(e) => { e.stopPropagation(); onSort(field) }}
    >
      {title}
      <Icon className={cn('size-3.5', !active && 'opacity-40')} />
    </button>
  )
}
