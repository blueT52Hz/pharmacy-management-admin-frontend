import { Star } from 'lucide-react'
import type { LeafletVersionSummary } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { formatDateTime } from '@/lib/format-display'
import { cn } from '@/lib/utils'

type Props = { versions: LeafletVersionSummary[]; selectedId: string; onSelect: (id: string) => void }

/** Danh sách version, mới nhất trước; version đầu là bản đang dùng. */
export function LeafletVersionList({ versions, selectedId, onSelect }: Props) {
  return (
    <ul className='space-y-2'>
      {versions.map((v, i) => (
        <li key={v.id}>
          <button
            type='button'
            aria-current={v.id === selectedId}
            onClick={() => onSelect(v.id)}
            className={cn(
              'hover:bg-muted/60 focus-visible:ring-ring w-full space-y-0.5 rounded-md border p-2 text-start outline-none focus-visible:ring-2',
              v.id === selectedId && 'border-primary bg-primary/5',
            )}
          >
            <span className='flex items-center gap-2 text-sm font-medium'>
              Phiên bản {v.version}
              {i === 0 && <Badge variant='secondary'>Đang dùng</Badge>}
              {v.rating === null ? (
                <Badge variant='outline' className='ms-auto'>Nhập từ file</Badge>
              ) : (
                <span className='ms-auto inline-flex items-center gap-0.5 tabular-nums' aria-label={`${v.rating} sao`}>
                  {v.rating} <Star className='size-3.5 fill-amber-400 text-amber-400' />
                </span>
              )}
            </span>
            <span className='text-muted-foreground block text-xs'>
              {formatDateTime(v.approvedAt)} - {v.approvedBy.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
