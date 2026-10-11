import { Check } from 'lucide-react'
import type { DqgMappingSuggestion } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

type Props = {
  suggestions: DqgMappingSuggestion[]
  /** Số đăng ký của thuốc bên ta, để đánh dấu gợi ý bị lệch. */
  ourRegistrationNumber: string
  selectedId?: string
  onSelect: (s: DqgMappingSuggestion) => void
  disabled?: boolean
}

/**
 * Gợi ý ghép mã sinh bằng so khớp chuỗi (KHÔNG dùng AI). Mỗi gợi ý hiện lý do
 * (`matchedOn`) và điểm để người dùng tự kiểm: ghép sai là gửi sai dữ liệu lên
 * hệ thống quốc gia và không sửa được. Nhà sản xuất hiện kèm để phân biệt hai bản
 * ghi quốc gia cùng tên, cùng điểm.
 */
export function DqgSuggestionList({
  suggestions,
  ourRegistrationNumber,
  selectedId,
  onSelect,
  disabled,
}: Props) {
  return (
    <ul className='space-y-2'>
      {suggestions.map((s) => {
        const selected = s.nationalDrugId === selectedId
        const regMismatch =
          !!ourRegistrationNumber &&
          s.nationalRegistrationNumber !== ourRegistrationNumber
        return (
          <li key={s.nationalDrugId}>
            <button
              type='button'
              disabled={disabled}
              onClick={() => onSelect(s)}
              aria-pressed={selected}
              className={cn(
                'hover:bg-accent w-full rounded-md border p-3 text-start text-sm transition-colors',
                selected && 'border-primary bg-primary/5'
              )}
            >
              <div className='flex items-start justify-between gap-2'>
                <span className='font-medium'>{s.nationalName}</span>
                {selected && <Check className='text-primary size-4 shrink-0' />}
              </div>
              <div className='text-muted-foreground mt-0.5 text-xs'>
                SĐK quốc gia: {s.nationalRegistrationNumber || '—'}
                {s.nationalManufacturer ? ` · NSX: ${s.nationalManufacturer}` : ''}
                {' · '}Mã: {s.nationalDrugId}
              </div>
              {regMismatch && (
                <div className='mt-1 text-xs text-amber-700 dark:text-amber-400'>
                  Lệch số đăng ký: bên ta ghi {ourRegistrationNumber}
                </div>
              )}
              <div className='mt-2 flex flex-wrap items-center gap-2'>
                <Badge variant='secondary'>Lý do: {s.matchedOn}</Badge>
                <Badge variant='outline'>Điểm {s.score.toFixed(2)}</Badge>
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
