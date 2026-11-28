import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { z } from 'zod'
import { PERMISSION_CODES, createRoleSchema } from '@/api/contract'
import { useCreateRole, useRoles } from '@/api/hooks/use-roles'
import { useSession } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { CUSTOMER_ROLE_LEVEL, myRoleLevel } from '@/lib/rbac-guards'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { PermissionGroupPicker } from './permission-group-picker'
import { useDisabledPermissionCodes } from './use-disabled-permission-codes'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

export function RoleCreateDialog({ open, onOpenChange }: Props) {
  const session = useSession()
  const { data: roles = [] } = useRoles()
  const createRole = useCreateRole()
  const disabledCodes = useDisabledPermissionCodes()

  const minLevel = CUSTOMER_ROLE_LEVEL + 1
  const maxLevel = session ? myRoleLevel(session, roles) - 1 : 0
  const existingLevels = [...new Set(roles.map((r) => r.level))].sort((a, b) => b - a)

  // Khoảng level phụ thuộc người đang đăng nhập nên bổ sung ràng buộc ở đây.
  const formSchema = createRoleSchema.extend({
    level: z
      .number({ error: 'Nhập level là số nguyên' })
      .int('Cấp độ phải là số nguyên')
      .min(minLevel, `Cấp độ tối thiểu ${minLevel}`)
      .max(maxLevel, `Cấp độ tối đa ${maxLevel} (thấp hơn vai trò của bạn)`),
  })
  type FormValues = z.infer<typeof formSchema>

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', description: '', level: minLevel, permissionCodes: [] },
  })
  const picked = form.watch('permissionCodes')

  const close = (v: boolean) => {
    onOpenChange(v)
    if (!v) form.reset()
  }

  const onSubmit = async (data: FormValues) => {
    try {
      await createRole.mutateAsync({ ...data, description: data.description || undefined })
      toast.success('Đã tạo vai trò')
      close(false)
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('name', { message: 'Tên vai trò đã tồn tại' })
      } else {
        // ROLE_LEVEL_FORBIDDEN, PERMISSION_NOT_GRANTABLE, ROLE_NOT_EDITABLE... hiện message của BE.
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>Thêm vai trò</DialogTitle>
          <DialogDescription>
            Mã vai trò được sinh tự động từ tên (CHỮ_HOA_GẠCH_DƯỚI) và không đổi được sau khi tạo.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='role-create-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField
                control={form.control}
                name='name'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tên vai trò *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder='VD: Thủ kho' />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='level'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cấp độ *</FormLabel>
                    <FormControl>
                      <Input
                        type='number'
                        min={minLevel}
                        max={maxLevel}
                        value={Number.isNaN(field.value) ? '' : field.value}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormDescription>
                      Từ {minLevel} đến {maxLevel}.
                      {existingLevels.length > 0 && ` Cấp độ đang dùng: ${existingLevels.join(', ')}.`}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name='description'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mô tả</FormLabel>
                  <FormControl>
                    <Textarea {...field} value={field.value ?? ''} rows={1} className='min-h-9' />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='permissionCodes'
              render={({ field }) => (
                <FormItem>
                  <div className='flex items-center justify-between'>
                    <FormLabel>Gán quyền *</FormLabel>
                    <span className='text-sm text-muted-foreground tabular-nums'>
                      {picked.length} / {PERMISSION_CODES.length} quyền
                    </span>
                  </div>
                  <PermissionGroupPicker
                    value={field.value}
                    onChange={field.onChange}
                    disabledCodes={disabledCodes}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => close(false)}>
            Đóng
          </Button>
          <Button form='role-create-form' type='submit' disabled={createRole.isPending}>
            Tạo vai trò
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
