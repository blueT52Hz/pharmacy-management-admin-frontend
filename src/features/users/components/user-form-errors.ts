import { toast } from 'sonner'
import type { UseFormReturn } from 'react-hook-form'
import { getApiError } from '@/lib/get-api-error'
import type { UserFormValues } from './user-form-schema'

/** Ô bị trùng: BE nêu tên cột trong message ("Giá trị đã tồn tại: email"); không rõ thì coi là SĐT. */
function duplicateField(message: string): 'username' | 'email' | 'phoneNumber' {
  if (/username/i.test(message)) return 'username'
  if (/email/i.test(message)) return 'email'
  return 'phoneNumber'
}

/** Map lỗi BE ({code, message}) lên form: trùng → lỗi ô, còn lại → toast. */
export function applyUserApiError(error: unknown, form: UseFormReturn<UserFormValues>) {
  const apiError = getApiError(error)
  switch (apiError?.code) {
    case 'DUPLICATE_CODE':
      form.setError(duplicateField(apiError.message), { message: 'Đã tồn tại' })
      return
    case 'INVALID_REFERENCE':
      toast.error(apiError.message || 'Vai trò và chi nhánh không khớp — đổi chi nhánh trước')
      return
    // BRANCH_ACCESS_DENIED, ROLE_LEVEL_FORBIDDEN, SUPER_ADMIN_PROTECTED, SELF_OPERATION_FORBIDDEN, ...
    default:
      toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
  }
}
