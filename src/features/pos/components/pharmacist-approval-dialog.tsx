import { useRef, useState } from 'react'
import { FileClock, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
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
import { InteractionReviewItem } from '@/components/interaction-warning-list'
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
  const titleRef = useRef<HTMLHeadingElement>(null)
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
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          titleRef.current?.focus()
        }}
        className={cn(
          'flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-hidden rounded-[1.6rem] border-0 bg-muted p-1 shadow-[0_20px_70px_-24px_rgba(21,44,48,.35)] motion-reduce:animate-none [&>[data-slot=dialog-close]]:rounded-full [&>[data-slot=dialog-close]]:p-2',
          manualCheck ? 'sm:max-w-lg' : 'sm:max-w-[42rem]'
        )}
      >
        <div className='min-h-0 overflow-y-auto overscroll-contain rounded-t-[1.35rem] bg-background'>
          <DialogHeader className='gap-2 px-4 pt-6 pb-5 text-start sm:px-7'>
            <DialogTitle ref={titleRef} tabIndex={-1} className='pe-9 text-balance text-2xl leading-tight font-semibold tracking-tight outline-none sm:text-[1.75rem]'>
              {manualCheck ? 'Kiểm tra tương tác thủ công' : 'Duyệt cảnh báo tương tác'}
            </DialogTitle>
            <DialogDescription className='text-pretty leading-relaxed'>
              {manualCheck
                ? 'Hệ thống không kiểm tra được tương tác. Dược sĩ cần đối chiếu các thuốc trong giỏ rồi xác nhận.'
                : atCheckout
                  ? `Cần duyệt ${targets.length} cảnh báo trước khi thanh toán.`
                  : `Đối chiếu ${targets.length} cảnh báo với các thuốc trong giỏ trước khi duyệt.`}
            </DialogDescription>
          </DialogHeader>

          {!manualCheck && (
            <section aria-label='Cảnh báo cần duyệt' className='mx-4 divide-y divide-foreground/10 rounded-2xl bg-muted/75 sm:mx-7'>
              {targets.map((warning) => <InteractionReviewItem key={warning.id} warning={warning} />)}
            </section>
          )}

          <div className={cn('space-y-5 px-4 pb-5 sm:px-7', !manualCheck && 'pt-6')}>
            <div className='space-y-2'>
              <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
                <Label htmlFor='approval-reason' className='font-semibold'>Lý do tiếp tục bán</Label>
                <span id='approval-reason-hint' className='text-xs text-muted-foreground tabular-nums'>
                  {remaining > 0 ? `Tối thiểu ${MIN_REASON} ký tự` : `${trimmedReason.length} ký tự`}
                </span>
              </div>
              <Textarea
                id='approval-reason'
                rows={2}
                aria-describedby='approval-reason-hint'
                required
                className='min-h-20 resize-y rounded-xl px-3.5 py-3 leading-relaxed shadow-none'
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder='Ghi căn cứ duyệt và nội dung đã tư vấn cho khách…'
              />
            </div>
            {needCredentials && (
              <PharmacistCredentialFields username={username} password={password} invalid={!!error}
                onUsernameChange={setUsername} onPasswordChange={setPassword} onSubmit={() => void submit()} />
            )}
            {error && (
              <p role='alert' className='rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive'>{error}</p>
            )}

            <p className='flex items-start gap-2 text-xs leading-relaxed text-muted-foreground'>
              <FileClock aria-hidden className='mt-0.5 size-4 shrink-0' />
              Hệ thống lưu tên người duyệt và lý do vào hoá đơn và nhật ký.
            </p>
          </div>
        </div>

        <DialogFooter className='shrink-0 flex-row justify-end rounded-b-[1.35rem] px-4 py-3 sm:px-7'>
          <Button variant='ghost' className='rounded-full px-5' disabled={approve.isPending} onClick={() => handleOpenChange(false)}>
            Huỷ
          </Button>
          <Button disabled={!canSubmit} onClick={() => void submit()} className='min-w-28 rounded-full px-6 motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(.32,.72,0,1)] motion-safe:active:scale-[.98]'>
            {approve.isPending && <LoaderCircle aria-hidden className='size-4 motion-safe:animate-spin' />}
            {approve.isPending ? 'Đang kiểm tra...' : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
