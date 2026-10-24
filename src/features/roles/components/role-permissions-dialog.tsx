import { useState } from 'react'
import { toast } from 'sonner'
import { PERMISSION_CODES, type PermissionCode, type Role } from '@/api/contract'
import { useRolePermissions, useUpdateRolePermissions } from '@/api/hooks/use-roles'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { PermissionGroupPicker } from './permission-group-picker'
import { useDisabledPermissionCodes } from './use-disabled-permission-codes'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; currentRow: Role }

/** Phần chọn quyền, mount sau khi đã có dữ liệu để khởi tạo state một lần. */
function PermissionsEditor({ role, initial, onDone }: {
  role: Role
  initial: PermissionCode[]
  onDone: () => void
}) {
  const [picked, setPicked] = useState<PermissionCode[]>(initial)
  const update = useUpdateRolePermissions()
  const disabledCodes = useDisabledPermissionCodes()
  const canUpdate = useCan('permission:update')
  // SUPER_ADMIN chỉ xem.
  const readOnly = role.code === 'SUPER_ADMIN' || !canUpdate

  const save = async () => {
    try {
      await update.mutateAsync({ code: role.code, permissionCodes: picked })
      toast.success('Đã lưu quyền của vai trò')
      onDone()
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <>
      <div className='space-y-2'>
        <div className='flex items-center justify-between text-sm'>
          <span className='font-medium'>Quyền</span>
          <span className='text-muted-foreground tabular-nums'>
            {picked.length} / {PERMISSION_CODES.length} quyền
          </span>
        </div>
        <PermissionGroupPicker
          value={picked}
          onChange={setPicked}
          disabledCodes={disabledCodes}
          readOnly={readOnly}
        />
      </div>
      <DialogFooter className='gap-2'>
        <Button variant='outline' onClick={onDone}>
          Đóng
        </Button>
        {!readOnly && (
          <Button onClick={save} disabled={update.isPending}>
            Lưu
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

export function RolePermissionsDialog({ open, onOpenChange, currentRow }: Props) {
  const { data, isLoading, isError } = useRolePermissions(open ? currentRow.code : null)
  const viewOnly = currentRow.code === 'SUPER_ADMIN'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{viewOnly ? 'Xem vai trò' : 'Sửa quyền vai trò'}</DialogTitle>
          <DialogDescription>
            {viewOnly
              ? 'SUPER_ADMIN luôn có toàn quyền và không thể chỉnh sửa.'
              : 'Chỉ sửa được danh sách quyền; tên, mô tả và level không đổi được.'}
          </DialogDescription>
        </DialogHeader>
        <dl className='grid gap-2 text-sm sm:grid-cols-3'>
          <div>
            <dt className='text-muted-foreground'>Tên</dt>
            <dd className='font-medium'>{currentRow.name}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>Mã</dt>
            <dd><code>{currentRow.code}</code></dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>Level</dt>
            <dd className='tabular-nums'>{currentRow.level}</dd>
          </div>
          <div className='sm:col-span-3'>
            <dt className='text-muted-foreground'>Mô tả</dt>
            <dd>{currentRow.description || '—'}</dd>
          </div>
        </dl>
        {isLoading && <Skeleton className='h-[360px] w-full' />}
        {isError && <p className='text-sm text-destructive'>Không tải được quyền của vai trò.</p>}
        {data && (
          <PermissionsEditor
            key={currentRow.code}
            role={currentRow}
            initial={data.permissionCodes}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
