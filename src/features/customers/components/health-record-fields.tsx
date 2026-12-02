import { useId } from 'react'
import { DEFAULT_FOR_WHOM, HEALTH_CONTENT_MAX, HEALTH_FOR_WHOM_MAX, type HealthRecord } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime } from '@/lib/format-display'
import { latestValidRecord } from './health-record-utils'

export type HealthRecordValue = { forWhom: string; content: string }

type Props = {
  value: HealthRecordValue
  onChange: (v: HealthRecordValue) => void
  /** Gợi ý nhãn "Mua cho" ("Bản thân" đầu); gõ tự do vẫn luôn được. */
  labels?: string[]
  /** Bệnh sử sẵn có của khách, để gợi ý "Chép vào" từ bản gần nhất cùng nhãn. */
  records?: HealthRecord[]
  disabled?: boolean
  /** Gọn cho POS: "Mua cho" và "Nội dung" cạnh nhau trên một hàng, nhãn nhỏ, ô nội dung 2 dòng. */
  compact?: boolean
}

const CONTENT_HINT = 'Triệu chứng, bệnh, dị ứng, bệnh nền, thuốc đang dùng, có thai/cho con bú...'

/**
 * Hai ô của một bản bệnh sử: "Mua cho" (ô gõ tự do kèm gợi ý nhãn) và "Nội dung". Chọn nhãn đã có bản thì hiện khung
 * "Bản gần nhất của <nhãn>" với nút "Chép vào". Dùng ở hộp thoại tab Bệnh sử và khối khai trong đơn POS.
 */
export function HealthRecordFields({ value, onChange, labels, records, disabled, compact }: Props) {
  const id = useId()
  const listId = `${id}-labels`
  const latest = latestValidRecord(records, value.forWhom)
  // "Bản thân" luôn có trong gợi ý dù BE chưa trả (khách lẻ, chưa tải được).
  const options = labels && labels.length > 0 ? labels : [DEFAULT_FOR_WHOM]

  if (compact) {
    return (
      <div className='space-y-2'>
        {/* Điện thoại: xếp dọc (nhãn - ô, nhãn - ô) full chiều ngang; từ md trở lên hai cột như cũ. */}
        <div className='grid grid-cols-[minmax(7rem,10rem)_1fr] gap-x-2 gap-y-1 max-md:flex max-md:flex-col'>
          <Label htmlFor={`${id}-for-whom`} className='text-xs max-md:order-1'>Mua cho *</Label>
          <Label htmlFor={`${id}-content`} className='text-xs max-md:order-3 max-md:mt-1'>Nội dung *</Label>
          <Input id={`${id}-for-whom`} list={listId} autoComplete='off' maxLength={HEALTH_FOR_WHOM_MAX} disabled={disabled}
            className='max-md:order-2'
            placeholder='Bản thân, Mẹ...' value={value.forWhom}
            onChange={(e) => onChange({ ...value, forWhom: e.target.value })} />
          <Textarea id={`${id}-content`} rows={2} maxLength={HEALTH_CONTENT_MAX} disabled={disabled}
            className='min-h-14 resize-none max-md:order-4' placeholder={CONTENT_HINT} value={value.content}
            onChange={(e) => onChange({ ...value, content: e.target.value })} />
          <datalist id={listId}>
            {options.map((l) => <option key={l} value={l} />)}
          </datalist>
        </div>
        {latest && (
          <div className='bg-muted/60 flex items-center gap-2 rounded-md px-2 py-1 text-xs'>
            <span className='min-w-0 flex-1 truncate'>
              <span className='font-medium'>Bản gần nhất của {latest.forWhom} ({formatDateTime(latest.createdAt)}): </span>
              <span className='text-muted-foreground'>{latest.content}</span>
            </span>
            <Button type='button' variant='outline' size='sm' className='h-6 shrink-0 px-2 text-xs' disabled={disabled}
              onClick={() => onChange({ ...value, content: latest.content })}>
              Chép vào
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className='space-y-3'>
      <div className='space-y-1.5'>
        <Label htmlFor={`${id}-for-whom`}>Mua cho *</Label>
        <Input id={`${id}-for-whom`} list={listId} autoComplete='off' maxLength={HEALTH_FOR_WHOM_MAX} disabled={disabled}
          placeholder='Bản thân, Mẹ, Con trai...' value={value.forWhom}
          onChange={(e) => onChange({ ...value, forWhom: e.target.value })} />
        <datalist id={listId}>
          {options.map((l) => <option key={l} value={l} />)}
        </datalist>
      </div>

      {latest && (
        <div className='bg-muted/60 space-y-1 rounded-md p-2 text-xs'>
          <div className='flex items-center justify-between gap-2'>
            <span className='font-medium'>Bản gần nhất của {latest.forWhom} ({formatDateTime(latest.createdAt)})</span>
            <Button type='button' variant='outline' size='sm' className='h-6 px-2 text-xs' disabled={disabled}
              onClick={() => onChange({ ...value, content: latest.content })}>
              Chép vào
            </Button>
          </div>
          <p className='text-muted-foreground line-clamp-3 whitespace-pre-wrap'>{latest.content}</p>
        </div>
      )}

      <div className='space-y-1.5'>
        <Label htmlFor={`${id}-content`}>Nội dung *</Label>
        <Textarea id={`${id}-content`} rows={3} maxLength={HEALTH_CONTENT_MAX} disabled={disabled}
          placeholder={CONTENT_HINT} value={value.content}
          onChange={(e) => onChange({ ...value, content: e.target.value })} />
      </div>
    </div>
  )
}
