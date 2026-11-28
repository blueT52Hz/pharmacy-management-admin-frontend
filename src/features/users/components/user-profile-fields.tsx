import type { Control } from 'react-hook-form'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { todayIso } from '@/lib/format-display'
import { DateInput } from '@/components/date-input'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { UserFormValues } from './user-form-schema'

const TEXT_FIELDS = [
  { name: 'fullName', label: 'Họ và tên *', type: 'text' },
  { name: 'phoneNumber', label: 'Số điện thoại *', type: 'tel' },
  { name: 'email', label: 'Email', type: 'email' },
] as const

const GENDERS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
] as const

const NONE = 'none'

/** Thông tin cá nhân của người dùng (dùng chung cho tạo và sửa). */
export function UserProfileFields({ control }: { control: Control<UserFormValues> }) {
  return (
    <>
      {TEXT_FIELDS.map(({ name, label, type }) => (
        <FormField
          key={name}
          control={control}
          name={name}
          render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <Input type={type} {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      ))}
      <FormField
        control={control}
        name='dateOfBirth'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Ngày sinh</FormLabel>
            <FormControl>
              <DateInput max={todayIso()} value={field.value ?? ''} onBlur={field.onBlur} onChange={(v) => field.onChange(v ?? '')} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='gender'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Giới tính</FormLabel>
            <Select
              value={field.value || NONE}
              onValueChange={(v) => field.onChange(v === NONE ? '' : v)}
            >
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder='Chọn giới tính' />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value={NONE}>Không xác định</SelectItem>
                {GENDERS.map((g) => (
                  <SelectItem key={g.value} value={g.value}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='address'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Địa chỉ</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
