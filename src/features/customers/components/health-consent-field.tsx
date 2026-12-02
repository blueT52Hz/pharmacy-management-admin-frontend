import { useId } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

/**
 * Ô tích đồng ý lưu thông tin sức khoẻ. Chỉ hiện khi khách chưa đồng ý hoặc là khách lẻ (xem `needsHealthConsent`);
 * người mua đồng ý thay khi mua cho người khác.
 */
export function HealthConsentField({ checked, onChange, disabled }: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className='flex items-start gap-2'>
      <Checkbox id={id} checked={checked} disabled={disabled} className='mt-0.5'
        onCheckedChange={(v) => onChange(v === true)} />
      <Label htmlFor={id} className='text-sm leading-snug font-normal'>
        Khách đồng ý lưu thông tin sức khỏe
        <span className='text-muted-foreground block text-xs'>(người mua đồng ý thay nếu mua cho người khác)</span>
      </Label>
    </div>
  )
}
