import { useState } from 'react'
import { INTERACTION_SEVERITY_LABELS } from '@/api/contract'
import type { DrugSafetyNotes } from '@/api/hooks/use-drug-safety-notes'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const FIRST_SHOWN = 5

type Note = DrugSafetyNotes['diseases'][number] & { management?: string }

type Props = {
  items: Note[]
  loading: boolean
  failed: boolean
  hasData: boolean
  emptyText: string
}

/** Lưu ý bệnh lý / thức ăn của một thuốc (BE đã xếp nặng trước): hiện vài mục đầu, bấm để xem hết. */
export function DrugSafetyNoteList({ items, loading, failed, hasData, emptyText }: Props) {
  const [all, setAll] = useState(false)
  const message = failed
    ? 'Không tải được lưu ý. Vẫn bán được, hãy tự đối chiếu.'
    : loading
      ? 'Đang tải lưu ý...'
      : !hasData
        ? 'Thuốc chưa có trong CSDL tương tác.'
        : items.length === 0
          ? emptyText
          : null
  if (message) return <p className='text-muted-foreground text-sm'>{message}</p>
  return (
    <div className='space-y-2'>
      <p className='text-muted-foreground text-xs'>Chỉ để tham khảo, không chặn bán. Nguồn: DDInter 2.0</p>
      {(all ? items : items.slice(0, FIRST_SHOWN)).map((n, i) => (
        <div key={i} className='bg-muted/40 space-y-1 rounded-md border p-3 text-sm'>
          <div className='flex flex-wrap items-center gap-1.5'>
            <Badge variant='outline'>{INTERACTION_SEVERITY_LABELS[n.severity]}</Badge>
            <span className='font-medium'>{n.name}</span>
            <span className='text-muted-foreground text-xs'>({n.ingredient})</span>
          </div>
          {n.description && <p>{n.description}</p>}
          {n.management && <p><span className='font-medium'>Xử trí: </span>{n.management}</p>}
        </div>
      ))}
      {!all && items.length > FIRST_SHOWN && (
        <Button type='button' variant='link' size='sm' className='px-0' onClick={() => setAll(true)}>
          Xem thêm {items.length - FIRST_SHOWN} mục
        </Button>
      )}
    </div>
  )
}
