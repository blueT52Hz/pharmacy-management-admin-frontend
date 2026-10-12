import type { UseFormReturn } from 'react-hook-form'
import type { UpdateDrugInput } from '@/api/contract'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { SelectDropdown } from '@/components/select-dropdown'

export type DrugForm = UseFormReturn<UpdateDrugInput>

// eslint-disable-next-line react-refresh/only-export-components
export const sectionTitle = 'text-sm font-semibold'
// eslint-disable-next-line react-refresh/only-export-components
export const grid = 'grid gap-4 sm:grid-cols-2'
/** Lưới trong các thẻ form: 4 cột ở màn rộng như KiotViet. */
// eslint-disable-next-line react-refresh/only-export-components
export const cardGrid = 'grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4'

type TextFieldName =
  | 'code' | 'name' | 'genericName' | 'strength' | 'packaging'
  | 'manufacturer' | 'countryOfOrigin' | 'registrationNumber' | 'barcode' | 'shortName'

/** Ô chữ. `locked` = điền từ DQG, chỉ đọc. */
export function TextField({ form, name, label, required, locked, placeholder }: {
  form: DrugForm
  name: TextFieldName
  label: string
  required?: boolean
  locked?: boolean
  placeholder?: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}{required && ' *'}</FormLabel>
          <FormControl>
            <Input {...field} placeholder={placeholder} readOnly={locked} className={cn(locked && 'bg-muted')} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function NumberField({ form, name, label }: {
  form: DrugForm
  name: 'minStock' | 'maxStock'
  label: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {/* Số canh phải như KiotViet. */}
            <Input type='number' min={0} {...field} className='text-end' onChange={(e) => field.onChange(Number(e.target.value))} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

/**
 * Select bắt buộc chọn. Ô trống → emptyMessage (message mặc định của zod cho
 * enum/id rỗng không phải tiếng Việt dễ hiểu); đã chọn mà vẫn lỗi (lỗi server
 * như BASE_UNIT_LOCKED) → hiện message thật.
 */
export function RequiredSelectField({ form, name, label, items, emptyMessage, onChange, placeholder = 'Chọn' }: {
  form: DrugForm
  name: 'dosageForm' | 'categoryId' | 'baseUnitId'
  label: string
  items: { label: string; value: string }[]
  emptyMessage: string
  onChange?: (value: string) => void
  placeholder?: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>{label} *</FormLabel>
          <SelectDropdown
            isControlled
            defaultValue={field.value ?? ''}
            onValueChange={(v) => {
              field.onChange(v)
              onChange?.(v)
            }}
            placeholder={placeholder}
            items={items}
            className='w-full'
          />
          {fieldState.error && (
            <p className='text-destructive text-sm'>
              {field.value ? fieldState.error.message : emptyMessage}
            </p>
          )}
        </FormItem>
      )}
    />
  )
}

/** Switch có dòng lỗi bên dưới (refine gắn lỗi vào isPrescriptionOnly). */
export function SwitchField({ form, name, label }: {
  form: DrugForm
  name: 'isPrescriptionOnly' | 'isControlled'
  label: string
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className='flex items-center gap-2'>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
            <FormLabel className='font-normal'>{label}</FormLabel>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

type HiddenFieldName = 'type' | 'trackLots' | 'openingStock' | 'isPrescriptionOnly' | 'nationalDrugId'

/**
 * Lỗi của field KHÔNG có ô trên form hiện tại (vd `type` khi server trả
 * TYPE_LOCKED, field dược bị ẩn với hàng thường) — tránh lỗi "im lặng".
 */
export function DrugFormHiddenErrors({ form, names }: { form: DrugForm; names: HiddenFieldName[] }) {
  const errors = form.formState.errors
  const messages = names
    .map((n) => errors[n]?.message)
    .filter((m): m is string => typeof m === 'string' && m !== '')
  if (messages.length === 0) return null
  return (
    <ul className='text-destructive space-y-1 rounded-md border border-destructive/40 p-3 text-sm'>
      {messages.map((m) => <li key={m}>{m}</li>)}
    </ul>
  )
}
