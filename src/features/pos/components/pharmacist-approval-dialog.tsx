import { useState } from 'react'
import type { InteractionWarning } from '@/api/contract'
import { useApproveInteraction } from '@/api/hooks/use-interactions'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { InteractionWarningCard } from '@/components/interaction-warning-list'
import { approvalKeyOf, toBuyerGroups, type CartApproval } from '../lib/interaction-approvals'
import { PharmacistCredentialFields } from './pharmacist-credential-fields'

const MIN_REASON = 20

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Dòng giỏ hiện tại (id hàng hoá BE + "Mua cho"). */
  lines: { drugId: string; forWhom?: string }[]
  /** Khoá của lần kiểm tra hiện tại - phiếu duyệt thủ công gắn với đúng giỏ này. */
  checkKey: string
  /** Cặp sẽ duyệt; rỗng = không kiểm tra được, dược sĩ xác nhận kiểm tra thủ công. */
  targets: InteractionWarning[]
  /** Mở vì bấm thanh toán khi còn cặp chưa duyệt. */
  atCheckout: boolean
  onApproved: (approval: CartApproval) => void
}

/**
 * Duyệt tại quầy (BE thật). Người đăng nhập có quyền `order:approve-interaction` chỉ nhập lý do; người khác (hoặc khi
 * BE từ chối, ví dụ khác chi nhánh) thì dược sĩ nhập tài khoản + mật khẩu của mình. Phiếu duyệt có hạn 10 phút.
 */
export function PharmacistApprovalDialog({ open, onOpenChange, lines, checkKey, targets, atCheckout, onApproved }: Props) {
  const approve = useApproveInteraction()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canApprove = useCan('order:approve-interaction')
  // State sống ở dialog (luôn mount) nên lý do đã gõ không mất khi sai mật khẩu.
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [selfRejected, setSelfRejected] = useState(false)

  const manualCheck = targets.length === 0
  const needCredentials = !canApprove || selfRejected
  const trimmedReason = reason.trim()
  const remaining = MIN_REASON - trimmedReason.length
  const canSubmit =
    remaining <= 0 && (!needCredentials || (username.trim() !== '' && password !== '')) && !approve.isPending
  const submitLabel = manualCheck ? 'Xác nhận' : targets.length > 1 ? 'Duyệt tất cả' : 'Duyệt'

  const submit = async () => {
    if (!canSubmit) return
    setError(null)
    try {
      const result = await approve.mutateAsync({
        productIds: [...new Set(lines.map((l) => l.drugId))],
        // Cùng cách đổi tên thành mã nhóm như lúc kiểm tra - không gửi tên người.
        lines: toBuyerGroups(lines).map((l) => ({ productId: l.drugId, ...(l.group ? { forWhom: l.group } : {}) })),
        branchId: branchId ?? undefined,
        approvalKeys: manualCheck ? undefined : targets.map(approvalKeyOf),
        ...(needCredentials ? { username: username.trim(), password } : {}),
        reason: trimmedReason,
      })
      onApproved({
        token: result.approvalToken,
        keys: result.approvalKeys,
        approverName: result.approver.fullName,
        reason: trimmedReason,
        expiresAt: Date.parse(result.expiresAt),
        manualKey: result.manual ? checkKey : undefined,
      })
      setPassword('')
      setReason('')
      setSelfRejected(false)
      onOpenChange(false)
    } catch (err) {
      // Xoá mật khẩu nhưng GIỮ tài khoản + lý do.
      setPassword('')
      const apiError = getApiError(err)
      if (!needCredentials && apiError?.code === 'INTERACTION_APPROVER_INVALID') {
        setSelfRejected(true)
        setError('Tài khoản của bạn không duyệt được cho chi nhánh này, nhờ dược sĩ nhập tài khoản của mình.')
      } else {
        setError(apiError?.message ?? 'Không duyệt được, hãy thử lại')
      }
    }
  }

  const handleOpenChange = (next: boolean) => {
    if (approve.isPending) return
    if (!next) {
      setPassword('')
      setError(null)
      setSelfRejected(false)
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{atCheckout ? 'Còn cảnh báo tương tác chưa duyệt' : 'Duyệt cảnh báo tương tác'}</DialogTitle>
          <DialogDescription>
            {manualCheck
              ? 'Hệ thống không kiểm tra được tương tác. Dược sĩ tự đối chiếu các thuốc trong giỏ rồi xác nhận.'
              : atCheckout
                ? `Cần duyệt ${targets.length} cặp dưới đây trước khi thanh toán. Đọc lại rồi duyệt một lần.`
                : 'Đọc lại cảnh báo nghiêm trọng dưới đây trước khi duyệt.'}
          </DialogDescription>
        </DialogHeader>

        {!manualCheck && (
          <div className='space-y-2'>
            {targets.map((w) => (
              <InteractionWarningCard key={w.id} warning={w} />
            ))}
          </div>
        )}

        <div className='space-y-1.5'>
          <Label htmlFor='approval-reason'>Lý do vẫn bán</Label>
          <Textarea
            id='approval-reason'
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder='Ví dụ: có đơn của bác sĩ chuyên khoa, đã tư vấn khách cách dùng và theo dõi'
          />
          <p className={remaining > 0 ? 'text-destructive text-xs' : 'text-muted-foreground text-xs'}>
            {remaining > 0
              ? `Cần thêm ít nhất ${remaining} ký tự (tối thiểu ${MIN_REASON})`
              : `${trimmedReason.length} ký tự`}
          </p>
        </div>

        {needCredentials && (
          <PharmacistCredentialFields username={username} password={password} invalid={!!error}
            onUsernameChange={setUsername} onPasswordChange={setPassword} onSubmit={() => void submit()} />
        )}
        {error && <p className='text-destructive text-sm'>{error}</p>}

        <p className='text-sm font-medium text-amber-700 dark:text-amber-400'>
          Việc duyệt được lưu vào hoá đơn và nhật ký hệ thống kèm tên người duyệt và lý do.
        </p>

        <DialogFooter>
          <Button variant='outline' onClick={() => handleOpenChange(false)}>
            Huỷ
          </Button>
          <Button variant='destructive' disabled={!canSubmit} onClick={() => void submit()}>
            {approve.isPending ? 'Đang kiểm tra...' : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
