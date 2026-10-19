import type { Control } from 'react-hook-form'
import type { Role } from '@/api/contract'
import type { BranchOption } from './use-user-form-branches'
import { branchScopeOfRole } from '@/lib/branch-scope'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { UserFormValues } from './user-form-schema'

type Props = {
  control: Control<UserFormValues>
  roles: Role[]
  branches: BranchOption[]
  roleCode: string
  /** Mã vai trò gán được (đã qua canAssignRole). */
  assignable: (role: Role) => boolean
  /** Khoá ô vai trò (đang sửa mà thiếu quyền user:role:update). */
  roleDisabled: boolean
  /** Vai trò hiện tại khi sửa — luôn hiện để Select không trống. */
  currentRoleCode?: string
}

/** Vai trò + chi nhánh: ẩn chi nhánh khi vai trò toàn chuỗi, bắt buộc khi vai trò thuộc chi nhánh. */
export function UserRoleBranchFields({
  control,
  roles,
  branches,
  roleCode,
  assignable,
  roleDisabled,
  currentRoleCode,
}: Props) {
  const scope = roleCode ? branchScopeOfRole(roleCode) : null
  return (
    <>
      <FormField
        control={control}
        name='roleCode'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Vai trò *</FormLabel>
            <Select value={field.value} onValueChange={field.onChange} disabled={roleDisabled}>
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder='Chọn vai trò' />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {roles
                  .filter((r) => assignable(r) || r.code === currentRoleCode)
                  .map((r) => (
                    <SelectItem key={r.code} value={r.code} disabled={!assignable(r)}>
                      {r.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      {scope === 'ALL' ? (
        <p className='text-muted-foreground self-end pb-2 text-sm'>
          Vai trò này làm việc ở mọi chi nhánh.
        </p>
      ) : (
        <FormField
          control={control}
          name='branchId'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Chi nhánh *</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className='w-full'>
                    <SelectValue placeholder='Chọn chi nhánh' />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  )
}
