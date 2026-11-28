import { Loader } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FormControl } from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type SelectDropdownProps = {
  onValueChange?: (value: string) => void
  defaultValue: string | undefined
  placeholder?: string
  isPending?: boolean
  /** depth: mức thụt lề trong danh sách (ô đã chọn vẫn hiện tên sạch). */
  items: { label: string; value: string; depth?: number }[] | undefined
  disabled?: boolean
  className?: string
  isControlled?: boolean
  /** false: không bọc trigger trong `FormControl` (đặt cạnh ô khác trong cùng FormItem → tránh trùng id). */
  asFormControl?: boolean
  /** id nhãn hiển thị ở chỗ khác (không phải FormLabel) — để trình đọc màn hình đọc tên ô. */
  'aria-labelledby'?: string
}

export function SelectDropdown({
  defaultValue,
  onValueChange,
  isPending,
  items,
  placeholder,
  disabled,
  className = '',
  isControlled = false,
  asFormControl = true,
  'aria-labelledby': ariaLabelledBy,
}: SelectDropdownProps) {
  const defaultState = isControlled
    ? { value: defaultValue, onValueChange }
    : { defaultValue, onValueChange }
  const trigger = (
    <SelectTrigger disabled={disabled} className={cn(className)} aria-labelledby={ariaLabelledBy}>
      <SelectValue placeholder={placeholder ?? 'Chọn'} />
    </SelectTrigger>
  )
  return (
    <Select {...defaultState}>
      {asFormControl ? <FormControl>{trigger}</FormControl> : trigger}
      <SelectContent>
        {isPending ? (
          <SelectItem disabled value='loading' className='h-14'>
            <div className='flex items-center justify-center gap-2'>
              <Loader className='h-5 w-5 animate-spin' />
              {'  '}
              Loading...
            </div>
          </SelectItem>
        ) : (
          items?.map(({ label, value, depth }) => (
            <SelectItem
              key={value}
              value={value}
              style={depth ? { paddingInlineStart: `${0.5 + depth}rem` } : undefined}
            >
              {label}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  )
}
