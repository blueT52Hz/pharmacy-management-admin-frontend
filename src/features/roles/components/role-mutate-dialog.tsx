import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  PERMISSION_CODES, roleUpsertSchema, type Role, type RoleUpsertInput,
} from '@/api/contract'
import { useCreateRole, useUpdateRole } from '@/api/hooks/use-roles'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { PermissionGroupPicker } from './permission-group-picker'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: Role
}

const EMPTY: RoleUpsertInput = { name: '', description: '', permissions: [] }

export function RoleMutateDialog({ open, onOpenChange, currentRow }: Props) {
  const session = useSession()
  const createRole = useCreateRole()
  const updateRole = useUpdateRole()
  const readOnly = !!currentRow?.isSystem

  // Superadmin cấp được mọi quyền; người khác chỉ cấp được quyền mình có.
  const disabledCodes = new Set(
    session?.isSuperAdmin
      ? []
      : PERMISSION_CODES.filter((c) => !session?.permissions.includes(c))
  )

  const form = useForm<RoleUpsertInput>({
    resolver: zodResolver(roleUpsertSchema),
    defaultValues: currentRow
      ? {
          name: currentRow.name,
          description: currentRow.description,
          permissions: currentRow.permissions,
        }
      : EMPTY,
  })
  const permissions = form.watch('permissions')

  const onSubmit = async (data: RoleUpsertInput) => {
    try {
      if (currentRow) await updateRole.mutateAsync({ id: currentRow.id, input: data })
      else await createRole.mutateAsync(data)
      toast.success('Đã lưu vai trò')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_ROLE_NAME') {
        form.setError('name', { message: apiError.message })
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  const isPending = createRole.isPending || updateRole.isPending
  const title = readOnly ? 'Xem vai trò hệ thống' : currentRow ? 'Sửa vai trò' : 'Thêm vai trò'

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
      }}
    >
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {readOnly
              ? 'SUPER_ADMIN luôn có toàn quyền và không thể chỉnh sửa.'
              : 'Tên được chuẩn hoá thành CHỮ_HOA_GẠCH_DƯỚI khi lưu.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='role-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='space-y-4'
          >
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tên vai trò *</FormLabel>
                    <FormControl>
                      <Input {...field} disabled={readOnly} placeholder='VD: DUOC_SI_CA_DEM' />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='description'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mô tả</FormLabel>
                    <FormControl>
                      <Textarea {...field} disabled={readOnly} rows={1} className='min-h-9' />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name='permissions'
              render={({ field }) => (
                <FormItem>
                  <div className='flex items-center justify-between'>
                    <FormLabel>Gán quyền</FormLabel>
                    <span className='text-sm text-muted-foreground tabular-nums'>
                      {permissions.length} / {PERMISSION_CODES.length} quyền
                    </span>
                  </div>
                  <PermissionGroupPicker
                    value={field.value}
                    onChange={field.onChange}
                    disabledCodes={disabledCodes}
                    readOnly={readOnly}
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
          {!readOnly && (
            <Button form='role-form' type='submit' disabled={isPending}>
              Lưu
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
