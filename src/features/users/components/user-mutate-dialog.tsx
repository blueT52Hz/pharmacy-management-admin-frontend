import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useRoles } from '@/api/hooks/use-roles'
import { useCreateUser, useUpdateUser } from '@/api/hooks/use-users'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { canAssignRole, grantsAllBranches } from '@/lib/rbac-guards'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { CheckboxListField } from './checkbox-list-field'
import { UserAccountFields } from './user-account-fields'
import { userFormSchema, type UserFormValues } from './user-form-schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: User
}

export function UserMutateDialog({ open, onOpenChange, currentRow }: Props) {
  const isCreate = !currentRow
  const session = useSession()
  const { data: roles = [] } = useRoles()
  // /branches đã lọc theo phạm vi của người thao tác → chỉ hiện chi nhánh được gán.
  const { data: branches = [] } = useBranches()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      isCreate,
      fullName: currentRow?.fullName ?? '',
      username: currentRow?.username ?? '',
      email: currentRow?.email ?? '',
      roleIds: currentRow?.roleIds ?? [],
      branchIds: currentRow?.branchIds ?? [],
      password: '',
      confirmPassword: '',
    },
  })
  const roleIds = form.watch('roleIds')
  const allBranches = grantsAllBranches(roleIds, roles)

  const roleOptions = roles.map((r) => ({
    value: r.id,
    label: r.name,
    description: r.description,
    disabledReason:
      session && !canAssignRole(session, r) ? 'Vai trò có quyền vượt quá bạn' : undefined,
  }))
  const branchOptions = branches.map((b) => ({ value: b.id, label: b.name }))

  const onSubmit = async (values: UserFormValues) => {
    const { isCreate: _isCreate, confirmPassword: _confirm, password, ...rest } = values
    if (!allBranches && rest.branchIds.length === 0) {
      form.setError('branchIds', {
        message: 'Vai trò đã chọn không có quyền mọi chi nhánh — chọn ít nhất 1 chi nhánh',
      })
      return
    }
    try {
      if (currentRow) {
        await updateUser.mutateAsync({
          id: currentRow.id,
          input: { ...rest, password: password || undefined },
        })
      } else {
        await createUser.mutateAsync({ ...rest, password })
      }
      toast.success('Đã lưu người dùng')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_USERNAME') {
        form.setError('username', { message: apiError.message })
      } else if (apiError?.code === 'BRANCH_REQUIRED') {
        form.setError('branchIds', { message: apiError.message })
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  const isPending = createUser.isPending || updateUser.isPending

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
              ? 'Tạo tài khoản và gán vai trò.'
              : 'Để trống mật khẩu nếu không muốn đổi.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='user-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='grid max-h-[65vh] gap-4 overflow-y-auto px-1 sm:grid-cols-2'
          >
            <UserAccountFields control={form.control} isCreate={isCreate} />
            <FormField
              control={form.control}
              name='roleIds'
              render={({ field }) => (
                <FormItem className='sm:col-span-2'>
                  <FormLabel>Vai trò *</FormLabel>
                  <CheckboxListField
                    idPrefix='user-role'
                    options={roleOptions}
                    value={field.value}
                    onChange={field.onChange}
                    emptyText='Chưa có vai trò nào'
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='branchIds'
              render={({ field }) => (
                <FormItem className='sm:col-span-2'>
                  <FormLabel>
                    Chi nhánh
                    {allBranches
                      ? ' (vai trò đã có quyền mọi chi nhánh — không bắt buộc)'
                      : ' *'}
                  </FormLabel>
                  <CheckboxListField
                    idPrefix='user-branch'
                    options={branchOptions}
                    value={field.value}
                    onChange={field.onChange}
                    emptyText='Bạn chưa được gán chi nhánh nào'
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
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
