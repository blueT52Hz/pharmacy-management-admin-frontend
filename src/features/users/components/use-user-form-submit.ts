import type { UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useChangeUserRole, useCreateUser, useUpdateUser } from '@/api/hooks/use-users'
import { branchScopeOfRole } from '@/lib/branch-scope'
import { getApiError } from '@/lib/get-api-error'
import { applyUserApiError } from './user-form-errors'
import type { UserFormValues } from './user-form-schema'

/** Gửi form: tạo = POST; sửa = PATCH thông tin trước, rồi đổi vai trò nếu roleCode đổi. */
export function useUserFormSubmit(
  form: UseFormReturn<UserFormValues>,
  currentRow: User | undefined,
  onDone: () => void
) {
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const changeRole = useChangeUserRole()

  const submit = async (v: UserFormValues) => {
    // Vai trò toàn chuỗi (ALL) không gắn chi nhánh.
    const chainWide = branchScopeOfRole(v.roleCode) === 'ALL'
    try {
      if (!currentRow) {
        await createUser.mutateAsync({
          fullName: v.fullName,
          phoneNumber: v.phoneNumber,
          email: v.email || undefined,
          address: v.address || undefined,
          dateOfBirth: v.dateOfBirth || undefined,
          gender: v.gender || undefined,
          roleCode: v.roleCode,
          branchId: chainWide ? undefined : v.branchId,
          username: v.username,
          password: v.password,
        })
      } else {
        const nextBranch = chainWide ? null : v.branchId
        await updateUser.mutateAsync({
          id: currentRow.id,
          input: {
            fullName: v.fullName,
            phoneNumber: v.phoneNumber,
            email: v.email || null,
            address: v.address || null,
            dateOfBirth: v.dateOfBirth || null,
            gender: v.gender || null,
            // Chỉ gửi chi nhánh khi đổi: tránh BE kiểm lại ràng buộc vai trò–chi nhánh không cần thiết.
            ...(nextBranch !== currentRow.branchId && { branchId: nextBranch }),
          },
        })
        if (v.roleCode !== currentRow.roleCode) {
          try {
            await changeRole.mutateAsync({ id: currentRow.id, roleCode: v.roleCode, reason: v.roleReason })
          } catch (roleError) {
            // Thông tin đã lưu: báo rõ để người dùng không tưởng chưa lưu gì.
            const msg = getApiError(roleError)?.message
            toast.error(`Đã lưu thông tin, chưa đổi được vai trò${msg ? `: ${msg}` : ''}`)
            return
          }
        }
      }
      toast.success('Đã lưu người dùng')
      onDone()
    } catch (error) {
      applyUserApiError(error, form)
    }
  }

  return {
    submit,
    isPending: createUser.isPending || updateUser.isPending || changeRole.isPending,
  }
}
