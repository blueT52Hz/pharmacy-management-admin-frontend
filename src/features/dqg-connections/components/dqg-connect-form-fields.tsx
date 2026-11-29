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

/**
 * Số GCN (bắt buộc, mọi loại) đặt trước, rộng hết dòng; mã chi nhánh (`store_id`, tuỳ chọn, chỉ chuỗi) bên dưới.
 * Xếp dọc thay vì 2 cột: nhãn mã chi nhánh dài xuống dòng làm hai ô lệch nhau.
 */
export function DqgBranchLicenseFields({ form, showStoreId }: FieldsProps & { showStoreId: boolean }) {
  return (
    <div className='space-y-4'>
      <FormField
        control={form.control}
        name='practiceLicenseCode'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Số GCN đủ điều kiện kinh doanh dược</FormLabel>
            <FormControl>
              <Input {...field} value={field.value ?? ''} />
            </FormControl>
            <FormDescription>
              Số GCN của riêng chi nhánh này, nhập đúng như đã đăng ký với CSDL Dược (bắt buộc trên mọi phiếu liên thông).
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      {showStoreId && (
        <FormField
          control={form.control}
          name='storeId'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Mã chi nhánh trên CSDL Dược (không bắt buộc)</FormLabel>
              <FormControl>
                <Input {...field} value={field.value ?? ''} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </div>
  )
}
