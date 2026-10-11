import type { UseFormReturn } from 'react-hook-form'
import type { ConnectDqgBranchInput } from '@/api/contract'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'

type FieldsProps = { form: UseFormReturn<ConnectDqgBranchInput> }

/** Tên đăng nhập (MST) + mật khẩu CSDL Dược. Sửa thiết lập: để trống = giữ nguyên. */
export function DqgCredentialFields({ form, isEdit }: FieldsProps & { isEdit: boolean }) {
  const keepHint = isEdit ? 'Để trống nếu không đổi' : undefined
  return (
    <div className='grid gap-4 sm:grid-cols-2'>
      <FormField
        control={form.control}
        name='username'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Tên đăng nhập (mã số thuế)</FormLabel>
            <FormControl>
              <Input {...field} autoComplete='off' placeholder={keepHint} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name='password'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mật khẩu</FormLabel>
            <FormControl>
              <PasswordInput {...field} autoComplete='new-password' placeholder={keepHint} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}

/** Chuỗi nhà thuốc: mã chi nhánh (`store_id`) + số GCN (`practice_license_code`). */
export function DqgChainBranchFields({ form }: FieldsProps) {
  return (
    <div className='space-y-2'>
      <div className='grid gap-4 sm:grid-cols-2'>
        <FormField
          control={form.control}
          name='storeId'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mã chi nhánh trên CSDL Dược</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='practiceLicenseCode'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Số GCN đủ điều kiện KD dược</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      <FormDescription>
        Đặc tả không có API tra danh sách chi nhánh — nhập theo thông tin đã đăng ký với
        CSDL Dược.
      </FormDescription>
    </div>
  )
}
