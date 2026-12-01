import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'

type SettingsSwitchFieldProps = {
  id: string
  label: string
  hint?: string
  checked: boolean
  disabled: boolean
  onCheckedChange?: (checked: boolean) => void
  className?: string
}

/** Một dòng thiết lập bật/tắt: nhãn (và mô tả) bên trái, công tắc bên phải. */
export function SettingsSwitchField({
  id, label, hint, checked, disabled, onCheckedChange, className,
}: SettingsSwitchFieldProps) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <div className='space-y-1'>
        <label htmlFor={id} className='text-sm font-medium'>{label}</label>
        {hint && <p className='text-xs text-muted-foreground'>{hint}</p>}
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
    </div>
  )
}
