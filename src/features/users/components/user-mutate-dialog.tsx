import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { User } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useRoles } from '@/api/hooks/use-roles'
import { useCan, useSession } from '@/hooks/use-can'
import { canAssignRole, myRoleLevel } from '@/lib/rbac-guards'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { useUserFormSubmit } from './use-user-form-submit'
import { UserAccountFields } from './user-account-fields'
import { userFormSchema, type UserFormValues } from './user-form-schema'
import { UserProfileFields } from './user-profile-fields'
import { UserRoleBranchFields } from './user-role-branch-fields'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: User
}

export function UserMutateDialog({ open, onOpenChange, currentRow }: Props) {
  const isCreate = !currentRow
  const session = useSession()
  const canChangeRole = useCan('user:role:update')
  const { data: roles = [] } = useRoles()
  const { data: allBranches = [] } = useBranches()
  // Chỉ gán vào chi nhánh đang hoạt động; chi nhánh đang gán (dù đã ngừng) vẫn hiện để ô chọn không trống.
  // Người gọi phạm vi BRANCH chỉ thao tác trong chi nhánh mình (chọn nơi khác sẽ bị BE từ chối).
  const branches = allBranches
    .filter((b) => b.status === 'ACTIVE' || b.id === currentRow?.branchId)
    .filter((b) => session?.branchScope !== 'BRANCH' || session.user.branchIds.includes(b.id))
    .map((b) => ({
      id: b.id,
      name: b.status === 'ACTIVE' ? b.name : `${b.name} (ngừng hoạt động)`,
    }))

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      isCreate,
      fullName: currentRow?.fullName ?? '',
      phoneNumber: currentRow?.phoneNumber ?? '',
      email: currentRow?.email ?? '',
      address: currentRow?.address ?? '',
      dateOfBirth: currentRow?.dateOfBirth?.slice(0, 10) ?? '',
      gender: currentRow?.gender ?? '',
      roleCode: currentRow?.roleCode ?? '',
      originalRoleCode: currentRow?.roleCode ?? '',
      roleReason: '',
      branchId: currentRow?.branchId ?? '',
      username: '',
      password: '',
      confirmPassword: '',
    },
  })

  const myLevel = session ? myRoleLevel(session, roles) : 0
  const assignable = (r: (typeof roles)[number]) =>
    canAssignRole(r, myLevel, !!session?.isSuperAdmin)

  const close = () => {
    onOpenChange(false)
    form.reset()
  }
  const { submit, isPending } = useUserFormSubmit(form, currentRow, close)

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <DialogContent className='sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{isCreate ? 'Thêm người dùng' : 'Sửa người dùng'}</DialogTitle>
          <DialogDescription>
            {isCreate
              ? 'Tạo tài khoản đăng nhập và gán vai trò.'
              : 'Cập nhật thông tin, vai trò và chi nhánh. Mật khẩu do người dùng tự đổi ở trang Tài khoản.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='user-form'
            onSubmit={form.handleSubmit(submit)}
            className='relative grid max-h-[65vh] gap-4 overflow-y-auto px-1 sm:grid-cols-2'
          >
            <UserProfileFields control={form.control} />
            <UserRoleBranchFields
              control={form.control}
              roles={roles}
              branches={branches}
              roleCode={form.watch('roleCode')}
              assignable={assignable}
              roleDisabled={!isCreate && !canChangeRole}
              currentRoleCode={currentRow?.roleCode}
            />
            {isCreate && <UserAccountFields control={form.control} />}
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button form='user-form' type='submit' disabled={isPending}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
