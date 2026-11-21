import { useState } from 'react'
import type { InteractionOverrideInput, InteractionWarning } from '@/api/contract'
import { useApproveInteraction } from '@/api/hooks/use-interactions'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { InteractionWarningCard } from '@/components/interaction-warning-list'
import { PasswordInput } from '@/components/password-input'

const MIN_REASON = 20

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Hàng hoá trong giỏ (id BE) — phiếu duyệt gắn với đúng giỏ này. */
  drugIds: string[]
  /** Cảnh báo nghiêm trọng hiện tại; rỗng = không kiểm tra được, dược sĩ xác nhận kiểm tra thủ công. */
  majors: InteractionWarning[]
  onConfirm: (override: InteractionOverrideInput) => void
}

/**
 * Dược sĩ duyệt tại quầy (BE thật): dược sĩ tự nhập TÀI KHOẢN + MẬT KHẨU của mình kèm lý do. BE kiểm người duyệt
 * có quyền `order:approve-interaction` và phụ trách chi nhánh, rồi cấp phiếu duyệt (hạn 10 phút) để gửi kèm đơn.
 */
export function PharmacistApprovalDialog({ open, onOpenChange, drugIds, majors, onConfirm }: Props) {
  const approve = useApproveInteraction()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  // State sống ở dialog (luôn mount) nên lý do đã gõ không mất khi sai mật khẩu.
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const manualCheck = majors.length === 0
  const trimmedReason = reason.trim()
  const remaining = MIN_REASON - trimmedReason.length
  const canSubmit = remaining <= 0 && username.trim() !== '' && password !== '' && !approve.isPending

  const submit = async () => {
    if (!canSubmit) return
    setError(null)
    try {
      const result = await approve.mutateAsync({
        productIds: [...new Set(drugIds)],
        branchId: branchId ?? undefined,
        username: username.trim(),
        password,
        reason: trimmedReason,
      })
      onConfirm({
        reason: trimmedReason,
        warningIds: result.warningIds,
        warningSummaries: manualCheck ? ['Kiểm tra thủ công'] : majors.map((w) => w.description),
        manual: result.manual,
        approvalToken: result.approvalToken,
        approverName: result.approver.fullName,
      })
      setPassword('')
      onOpenChange(false)
    } catch (err) {
      // Xoá mật khẩu nhưng GIỮ tài khoản + lý do.
      setPassword('')
      setError(getApiError(err)?.message ?? 'Không duyệt được, hãy thử lại')
    }
  }

  const handleOpenChange = (next: boolean) => {
    if (approve.isPending) return
    if (!next) {
      setPassword('')
      setError(null)
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Dược sĩ duyệt cảnh báo tương tác</DialogTitle>
          <DialogDescription>
            {manualCheck
              ? 'Hệ thống không kiểm tra được tương tác. Dược sĩ tự đối chiếu các thuốc trong giỏ rồi xác nhận.'
              : 'Dược sĩ đọc lại các cảnh báo nghiêm trọng dưới đây trước khi duyệt.'}
          </DialogDescription>
        </DialogHeader>

        {!manualCheck && (
          <div className='space-y-2'>
            {majors.map((w) => (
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

        <div className='grid gap-3 sm:grid-cols-2'>
          <div className='space-y-1.5'>
            <Label htmlFor='approval-username'>Tài khoản dược sĩ</Label>
            <Input
              id='approval-username'
              autoComplete='off'
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='approval-password'>Mật khẩu dược sĩ</Label>
            <PasswordInput
              id='approval-password'
              autoComplete='off'
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
              aria-invalid={error ? true : undefined}
            />
          </div>
        </div>
        {error && <p className='text-destructive text-sm'>{error}</p>}

        <p className='text-sm font-medium text-amber-700 dark:text-amber-400'>
          Việc duyệt được lưu vào hoá đơn và nhật ký hệ thống kèm tên dược sĩ và lý do.
        </p>

        <DialogFooter>
          <Button variant='outline' onClick={() => handleOpenChange(false)}>
            Huỷ
          </Button>
          <Button variant='destructive' disabled={!canSubmit} onClick={() => void submit()}>
            {approve.isPending ? 'Đang kiểm tra...' : 'Dược sĩ duyệt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
