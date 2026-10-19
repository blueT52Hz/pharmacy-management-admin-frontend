import { Pencil, Trash2 } from 'lucide-react'
import type { Role } from '@/api/contract'
import { useCan, useSession } from '@/hooks/use-can'
import { canAssignRole } from '@/lib/rbac-guards'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useRolesContext } from './roles-provider'

type ActionButtonProps = {
  label: string
  /** Có lý do = nút bị disable, tooltip hiện lý do. */
  reason: string | null
  onClick: () => void
  children: React.ReactNode
  destructive?: boolean
}

function ActionButton({ label, reason, onClick, children, destructive }: ActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* span giữ tooltip hoạt động khi button disabled */}
        <span>
          <Button
            variant='ghost'
            size='icon'
            className={destructive ? 'size-8 text-destructive' : 'size-8'}
            disabled={!!reason}
            onClick={onClick}
            aria-label={label}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason ?? label}</TooltipContent>
    </Tooltip>
  )
}

/** Theo bản mẫu: 2 icon button inline thay vì dropdown. */
export function RoleRowActions({ role }: { role: Role }) {
  const session = useSession()
  const canUpdate = useCan('permission:update')
  const canDelete = useCan('permission:update')
  const { setOpen, setCurrentRow } = useRolesContext()
  const withinReach = !!session && canAssignRole(session, role)

  const open = (type: 'update' | 'delete') => {
    setCurrentRow(role)
    setOpen(type)
  }

  // Role hệ thống vẫn mở được dialog ở chế độ chỉ xem.
  const editReason = role.isSystem
    ? null
    : !canUpdate
      ? 'Bạn không có quyền sửa vai trò'
      : !withinReach
        ? 'Vai trò có quyền vượt quá bạn'
        : null

  const deleteReason = role.isSystem
    ? 'Không thể xoá vai trò hệ thống'
    : !canDelete
      ? 'Bạn không có quyền xoá vai trò'
      : !withinReach
        ? 'Vai trò có quyền vượt quá bạn'
        : null

  return (
    <div className='flex justify-end gap-1'>
      <ActionButton
        label={role.isSystem ? 'Xem' : 'Sửa'}
        reason={editReason}
        onClick={() => open('update')}
      >
        <Pencil className='size-4' />
      </ActionButton>
      <ActionButton
        label='Xoá'
        reason={deleteReason}
        onClick={() => open('delete')}
        destructive
      >
        <Trash2 className='size-4' />
      </ActionButton>
    </div>
  )
}
