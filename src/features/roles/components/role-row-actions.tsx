import { Pencil, Trash2 } from 'lucide-react'
import type { Role } from '@/api/contract'
import { useCan, useSession } from '@/hooks/use-can'
import { useRoles } from '@/api/hooks/use-roles'
import { myRoleLevel } from '@/lib/rbac-guards'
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
  const { data: roles = [] } = useRoles()
  const canUpdate = useCan('permission:update')
  const { setOpen, setCurrentRow } = useRolesContext()
  const myLevel = session ? myRoleLevel(session, roles) : 0
  const withinReach = !!session && (session.isSuperAdmin || role.level < myLevel)

  const open = (type: 'update' | 'delete') => {
    setCurrentRow(role)
    setOpen(type)
  }

  // SUPER_ADMIN chỉ xem; còn lại cần quyền ghi và level thấp hơn mình.
  const viewOnly = role.code === 'SUPER_ADMIN'
  const reachReason = !canUpdate
    ? 'Bạn không có quyền sửa vai trò'
    : !withinReach
      ? 'Vai trò có level không thấp hơn bạn'
      : null
  const editReason = viewOnly ? null : reachReason

  return (
    <div className='flex justify-end gap-1'>
      <ActionButton
        label={viewOnly ? 'Xem' : 'Sửa quyền'}
        reason={editReason}
        onClick={() => open('update')}
      >
        <Pencil className='size-4' />
      </ActionButton>
      {!role.isSystem && (
        <ActionButton label='Xoá' reason={reachReason} onClick={() => open('delete')} destructive>
          <Trash2 className='size-4' />
        </ActionButton>
      )}
    </div>
  )
}
