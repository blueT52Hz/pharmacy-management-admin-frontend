import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { StockTransferDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { can, canAccessBranch } from '@/lib/authz'
import {
  canApproveLike,
  canDraft,
  canReceive,
  canSubmit,
} from '@/lib/transfer-permissions'
import { useSession } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { TransferDirection } from './transfers-columns'
import { useTransfersContext, type TransfersDialogType } from './transfers-provider'

type Props = { transfer: StockTransferDetail; direction: TransferDirection }

type Action = { type: TransfersDialogType; label: string; destructive?: boolean }

/**
 * Menu theo bảng "trạng thái x tab" của plan. Quyền đọc từ
 * @/lib/transfer-permissions — CÙNG hàm mà handler dùng để trả 403,
 * nên UI và server không thể lệch luật. Không đủ quyền thì ẩn mục.
 */
export function TransferRowActions({ transfer, direction }: Props) {
  const session = useSession()
  const { setOpen, setCurrentRow } = useTransfersContext()
  if (!session) return null

  const actions: Action[] = []
  const outgoing = direction === 'outgoing'

  // Chế độ BE: không có nháp/từ chối; phiếu chờ gửi sửa được (PUT), Duyệt = Gửi hàng (ship), huỷ cần transfer:cancel.
  const be = isRealDomain('stock-transfer')

  if (outgoing) {
    if (be) {
      if (transfer.status === 'pending' && canDraft(session, transfer)) actions.push({ type: 'update', label: 'Sửa' })
      if (transfer.status === 'pending' && canApproveLike(session, transfer)) {
        actions.push({ type: 'approve', label: 'Gửi hàng' })
      }
    } else if (transfer.status === 'draft') {
      if (canDraft(session, transfer)) actions.push({ type: 'update', label: 'Sửa' })
      if (canSubmit(session, transfer)) actions.push({ type: 'submit', label: 'Gửi duyệt' })
    }
    if (!be && transfer.status === 'pending' && canApproveLike(session, transfer)) {
      actions.push({ type: 'approve', label: 'Duyệt' })
      actions.push({ type: 'reject', label: 'Từ chối' })
    }
  } else if (transfer.status === 'in_transit' && canReceive(session, transfer)) {
    actions.push({ type: 'receive', label: 'Nhận hàng' })
  }

  // Huỷ chỉ ở tab chuyển đi: mock từ nháp/đang chuyển; BE từ chờ gửi/đang chuyển (quyền transfer:cancel).
  const canCancel = be
    ? outgoing &&
      (transfer.status === 'pending' || transfer.status === 'in_transit') &&
      can(session, 'transfer:cancel') &&
      canAccessBranch(session, transfer.fromBranchId)
    : outgoing &&
      (transfer.status === 'draft' || transfer.status === 'in_transit') &&
      canApproveLike(session, transfer)

  const run = (type: TransfersDialogType) => {
    setCurrentRow(transfer)
    setOpen(type)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        {actions.map((a) => (
          <DropdownMenuItem key={a.type} onClick={() => run(a.type)}>
            {a.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onClick={() => run('view')}>Xem</DropdownMenuItem>
        {canCancel && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onClick={() => run('cancel')}>
              Huỷ phiếu
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
