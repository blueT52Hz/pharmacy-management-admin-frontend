import { Ban } from 'lucide-react'
import type { HealthRecord } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { groupByForWhom } from './health-record-utils'
import { healthRecordDomId } from './health-summary-scroll'

type Props = {
  records: HealthRecord[]
  /** Truyền khi người dùng có `health-record:invalidate`; không truyền thì không hiện nút. Chỉ đánh dấu, không sửa/xoá. */
  onInvalidate?: (record: HealthRecord) => void
}

/**
 * Bệnh sử nhóm theo "Mua cho" (nhóm có bản mới nhất đứng đầu). Bản đã đánh dấu "không còn đúng" mờ đi, gạch ngang nội
 * dung và hiện lý do. Dùng ở tab Bệnh sử của khách và khung bệnh sử ở POS.
 */
export function HealthRecordList({ records, onInvalidate }: Props) {
  return (
    <div className='space-y-3'>
      {groupByForWhom(records).map((g) => (
        <section key={g.forWhom.trim().toLowerCase()} className='space-y-1.5'>
          <h4 className='text-sm font-semibold'>Mua cho: {g.forWhom}</h4>
          <ul className='space-y-1.5'>
            {g.records.map((r) => (
              <li key={r.id} id={healthRecordDomId(r.id)} className={cn('rounded-md border p-2 text-sm transition-shadow', r.invalidated && 'bg-muted/40 text-muted-foreground')}>
                <p className={cn('whitespace-pre-wrap', r.invalidated && 'line-through')}>{r.content}</p>
                <div className='text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs'>
                  <span>{formatDateTime(r.createdAt)}</span>
                  <span>{r.branchName}</span>
                  {r.createdByName && <span>Khai bởi {r.createdByName}</span>}
                  {!r.invalidated && onInvalidate && (
                    <Button type='button' variant='ghost' size='sm' className='ms-auto h-6 px-2 text-xs'
                      onClick={() => onInvalidate(r)}>
                      <Ban className='size-3' /> Không còn đúng
                    </Button>
                  )}
                </div>
                {r.invalidated && (
                  <p className='mt-1 text-xs italic'>
                    Không còn đúng{r.invalidatedAt ? ` (${formatDateTime(r.invalidatedAt)})` : ''}
                    {r.invalidatedByName ? ` - ${r.invalidatedByName}` : ''}: {r.invalidReason ?? ''}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
