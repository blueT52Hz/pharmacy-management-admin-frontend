import type { UseFormReturn } from 'react-hook-form'
import { MAX_STOCK_DEFAULT, type UpdateDrugInput } from '@/api/contract'
import { cn } from '@/lib/utils'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { FieldHint } from '@/components/field-hint'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/number-input'
import { Switch } from '@/components/ui/switch'
import { SelectDropdown } from '@/components/select-dropdown'
import { BeMissingNote } from '@/components/be-missing'
import { isBeMissingName } from './be-missing-field'

export type DrugForm = UseFormReturn<UpdateDrugInput>

// eslint-disable-next-line react-refresh/only-export-components
export const sectionTitle = 'text-sm font-semibold'
// eslint-disable-next-line react-refresh/only-export-components
export const grid = 'grid gap-4 sm:grid-cols-2'
/** Lưới trong các thẻ form: 4 cột ở màn rộng như KiotViet. */
// eslint-disable-next-line react-refresh/only-export-components
export const cardGrid = 'grid items-start gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4'

type TextFieldName =
  | 'code' | 'name' | 'genericName' | 'strength' | 'packaging'
  | 'manufacturer' | 'countryOfOrigin' | 'registrationNumber' | 'barcode' | 'shortName'

/**
 * Ô chữ. `locked` = điền từ DQG, chỉ đọc. Trường BE chưa có (chế độ BE) tự bị khoá `disabled`
 * + ghi chú "BE chưa hỗ trợ" — giá trị không được gửi lên BE.
 */
export function TextField({ form, name, label, required, locked, placeholder, hint }: {
  form: DrugForm
  name: TextFieldName
  label: string
  required?: boolean
  locked?: boolean
  placeholder?: string
  /** Rê chuột vào ô (kể cả ô khoá) hiện đủ nội dung — cho ô chữ dài bị cắt. */
  hint?: boolean
}) {
  const beMissing = isBeMissingName(name)
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => {
        const input = (
          <FormControl>
            <Input
              {...field}
              placeholder={placeholder}
              readOnly={locked}
              disabled={beMissing}
              className={cn(locked && 'bg-muted')}
            />
          </FormControl>
        )
        return (
        <FormItem>
          <FormLabel>{label}{required && !beMissing && ' *'}</FormLabel>
          {hint ? <FieldHint label={label} value={field.value ?? ''} onlyWithValue>{input}</FieldHint> : input}
          <FormMessage />
          {beMissing && <BeMissingNote />}
        </FormItem>
        )
      }}
    />
  )
}

export function NumberField({ form, name, label }: {
  form: DrugForm
  name: 'minStock' | 'maxStock'
  label: string
}) {
  const beMissing = isBeMissingName(name)
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            {/* Số canh phải như KiotViet. Trống = mặc định (0 / 999.999.999) hiện mờ. */}
            <NumberInput
              min={0}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              value={field.value}
              emptyValue={name === 'maxStock' ? MAX_STOCK_DEFAULT : 0}
              disabled={beMissing}
              className='text-end'
              onValueChange={field.onChange}
            />
          </FormControl>
          <FormMessage />
          {beMissing && <BeMissingNote />}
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
export function RequiredSelectField({
  form, name, label, items, emptyMessage, onChange, placeholder = 'Chọn', required = true,
}: {
  form: DrugForm
  name: 'dosageForm' | 'categoryId' | 'baseUnitId'
  label: string
  items: { label: string; value: string }[]
  emptyMessage: string
  onChange?: (value: string) => void
  placeholder?: string
  /** false = không đòi chọn (vd dạng bào chế ở chế độ BE) → bỏ dấu *. */
  required?: boolean
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>{label}{required && ' *'}</FormLabel>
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

/** Switch có dòng lỗi bên dưới (refine gắn lỗi vào isPrescriptionOnly). `locked`: chỉ xem (giá trị lấy từ nguồn khác). */
export function SwitchField({ form, name, label, locked }: {
  form: DrugForm
  name: 'isPrescriptionOnly' | 'isControlled'
  label: string
  locked?: boolean
}) {
  const beMissing = isBeMissingName(name)
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <div className='flex items-center gap-2'>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} disabled={beMissing || locked} />
            </FormControl>
            <FormLabel className='font-normal'>{label}</FormLabel>
          </div>
          <FormMessage />
          {beMissing && <BeMissingNote />}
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
