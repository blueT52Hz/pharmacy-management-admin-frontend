import { useId } from 'react'
import { DEFAULT_FOR_WHOM, HEALTH_FOR_WHOM_MAX } from '@/api/contract'
import { useForWhomLabels } from '@/api/hooks/use-health-records'
import { usePosHealthContext } from '../lib/use-pos-health-context'

type Props = {
  value?: string
  onChange: (v?: string) => void
  disabled?: boolean
}

/**
 * Ô "Mua cho" của một dòng thuốc: gõ tự do (tối đa 50 ký tự) kèm gợi ý nhãn của khách đang chọn ("Bản thân" đầu).
 * Bỏ trống = không gắn nhãn. Chưa chọn khách hoặc không tải được gợi ý thì chỉ còn "Bản thân".
 */
export function PosForWhomInput({ value, onChange, disabled }: Props) {
  const id = useId()
  const { customerId, lookupPhone } = usePosHealthContext()
  const { data: labels } = useForWhomLabels(customerId, lookupPhone)
  const options = labels && labels.length > 0 ? labels : [DEFAULT_FOR_WHOM]

  return (
    <label className='text-muted-foreground flex items-center gap-2 text-xs'>
      <span className='shrink-0'>Mua cho</span>
      <input list={id} autoComplete='off' maxLength={HEALTH_FOR_WHOM_MAX} disabled={disabled}
        placeholder='Bản thân, Mẹ, Con trai...' title='Bỏ trống nếu không cần' value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className='text-foreground focus:border-primary min-w-0 flex-1 border-b bg-transparent outline-none' />
      <datalist id={id}>
        {options.map((l) => <option key={l} value={l} />)}
      </datalist>
    </label>
  )
}
