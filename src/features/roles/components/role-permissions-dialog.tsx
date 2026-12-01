import { useState } from 'react'
import { toast } from 'sonner'
import {
  GRANTABLE_PERMISSIONS, isGrantablePermission, PERMISSIONS, SUPER_ADMIN_ONLY_PERMISSIONS, type PermissionCode, type Role,
} from '@/api/contract'
import { useRolePermissions, useUpdateRolePermissions } from '@/api/hooks/use-roles'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReasonField } from '@/components/reason-field'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { PermissionGroupPicker } from './permission-group-picker'
import { useDisabledPermissionCodes } from './use-disabled-permission-codes'
import { useRoleEditBlock } from './use-role-edit-block'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; currentRow: Role }

/** Phần chọn quyền, mount sau khi đã có dữ liệu để khởi tạo state một lần. */
function PermissionsEditor({ role, initial: rawInitial, readOnly, onDone }: {
  role: Role
  initial: PermissionCode[]
  readOnly: boolean
  onDone: () => void
}) {
  // Quyền chỉ Quản trị toàn hệ thống (dữ liệu cũ) không hiện trong picker và không gửi lại khi lưu.
  const initial = rawInitial.filter(isGrantablePermission)
  const [picked, setPicked] = useState<PermissionCode[]>(initial)
  const update = useUpdateRolePermissions()
  const disabledCodes = useDisabledPermissionCodes()
  // BE (audit v2.1): lưu ma trận quyền bắt buộc lý do → bấm Lưu mở bước xác nhận liệt kê quyền thêm/bớt + ô lý do.
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const added = picked.filter((c) => !initial.includes(c))
  const removed = initial.filter((c) => !picked.includes(c))
  // Quyền chỉ superadmin (dữ liệu cũ) bị bỏ khỏi vai trò khi lưu vì không gửi lại: báo ở bước xác nhận.
  const droppedSuperOnly = rawInitial.filter((c) => SUPER_ADMIN_ONLY_PERMISSIONS.includes(c))

  const askConfirm = () => {
    if (!added.length && !removed.length) {
      toast.info('Chưa thay đổi quyền nào')
      return
    }
    setConfirming(true)
  }

  const save = async () => {
    try {
      await update.mutateAsync({ code: role.code, permissionCodes: picked, reason })
      toast.success('Đã lưu quyền của vai trò')
      setConfirming(false)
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
            {picked.length} / {GRANTABLE_PERMISSIONS.length} quyền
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
          <Button onClick={askConfirm} disabled={update.isPending}>
            Lưu
          </Button>
        )}
      </DialogFooter>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(v) => !update.isPending && setConfirming(v)}
        isLoading={update.isPending}
        disabled={!reason.trim()}
        className='sm:max-w-lg'
        title={`Lưu quyền của vai trò ${role.name}?`}
        desc='Kiểm tra lại các quyền thay đổi. Người dùng giữ vai trò này nhận quyền mới sau khi đăng nhập lại / làm mới quyền.'
        confirmText='Lưu'
        handleConfirm={save}
      >
        <div className='max-h-60 space-y-3 overflow-y-auto text-sm'>
          <PermissionDiffList title='Thêm' tone='text-emerald-600' codes={added} />
          <PermissionDiffList title='Bỏ' tone='text-destructive' codes={removed} />
          {droppedSuperOnly.length > 0 && (
            <p className='text-destructive'>
              Sẽ bỏ quyền chỉ dành cho Quản trị toàn hệ thống: {droppedSuperOnly.map((c) => LABEL.get(c) ?? c).join(', ')}
            </p>
          )}
        </div>
        <ReasonField required value={reason} onChange={setReason} disabled={update.isPending} />
      </ConfirmDialog>
    </>
  )
}

const LABEL = new Map<PermissionCode, string>(PERMISSIONS.map((p) => [p.code, p.label]))

function PermissionDiffList({ title, tone, codes }: { title: string; tone: string; codes: PermissionCode[] }) {
  if (!codes.length) return null
  return (
    <div>
      <p className={`font-medium ${tone}`}>
        {title} {codes.length} quyền
      </p>
      <ul className='mt-1 list-disc space-y-0.5 ps-5'>
        {codes.map((c) => (
          <li key={c}>
            {LABEL.get(c) ?? c} <code className='text-muted-foreground text-xs'>{c}</code>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function RolePermissionsDialog({ open, onOpenChange, currentRow }: Props) {
  const { data, isLoading, isError } = useRolePermissions(open ? currentRow.code : null)
  // Không sửa được (SUPER_ADMIN, thiếu `permission:update`, level không thấp hơn mình) → chỉ xem, ghi rõ lý do.
  const editBlock = useRoleEditBlock(currentRow)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{editBlock ? 'Xem quyền vai trò' : 'Sửa quyền vai trò'}</DialogTitle>
          <DialogDescription>
            {editBlock
              ? `Chỉ xem: ${editBlock}.`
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
            <dt className='text-muted-foreground'>Cấp độ</dt>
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
            readOnly={!!editBlock}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
