import { useState } from 'react'
import {
  INTERACTION_KIND_LABELS,
  type InteractionOverrideInput,
  type InteractionWarning,
} from '@/api/contract'
import { useVerifyPassword } from '@/api/hooks/use-interactions'
import { getApiError } from '@/lib/get-api-error'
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
import { PasswordInput } from '@/components/password-input'

const MIN_REASON = 20

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Toàn bộ cảnh báo major hiện tại — hiện đầy đủ, không thu gọn. */
  majors: InteractionWarning[]
  /** Gọi sau khi mật khẩu đúng. Server tự điền byUserId/at khi tạo hoá đơn. */
  onConfirm: (override: InteractionOverrideInput) => void
}

/** Mô tả ngắn lưu vào hoá đơn: KB có thể đổi, hoá đơn phải ghi đúng điều đã bỏ qua lúc đó. */
function summarize(w: InteractionWarning): string {
  return `[${INTERACTION_KIND_LABELS[w.kind]}] ${w.drugNames.join(' + ')}: ${w.description}`
}

export function InteractionOverrideDialog({ open, onOpenChange, majors, onConfirm }: Props) {
  const verify = useVerifyPassword()
  // State sống ở dialog (luôn mount) nên lý do đã gõ không mất khi sai mật khẩu.
  const [reason, setReason] = useState('')
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const trimmed = reason.trim()
  const remaining = MIN_REASON - trimmed.length
  const canSubmit = remaining <= 0 && password.length > 0 && !verify.isPending

  const submit = async () => {
    if (!canSubmit) return
    setPasswordError(null)
    try {
      await verify.mutateAsync({ password })
    } catch (error) {
      const api = getApiError(error)
      setPasswordError(
        api?.code === 'INVALID_PASSWORD'
          ? api.message
          : 'Không xác thực được mật khẩu, hãy thử lại'
      )
      // Xoá mật khẩu sai nhưng GIỮ lý do — gõ lại 20 ký tự là phạt vô lý.
      setPassword('')
      return
    }
    onConfirm({
      reason: trimmed,
      warningIds: majors.map((w) => w.id),
      warningSummaries: majors.map(summarize),
    })
    setPassword('')
    setPasswordError(null)
    onOpenChange(false)
  }

  const handleOpenChange = (next: boolean) => {
    if (verify.isPending) return
    if (!next) {
      setPassword('')
      setPasswordError(null)
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Ghi đè cảnh báo nghiêm trọng</DialogTitle>
          <DialogDescription>
            Đọc lại chính xác điều bạn đang bỏ qua trước khi tiếp tục.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-2'>
          {majors.map((w) => (
            <InteractionWarningCard key={w.id} warning={w} />
          ))}
        </div>

        <div className='space-y-1.5'>
          <Label htmlFor='override-reason'>Lý do ghi đè</Label>
          <Textarea
            id='override-reason'
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder='Ví dụ: có đơn của bác sĩ, đã tư vấn khách và hướng dẫn cách dùng'
          />
          <p className={remaining > 0 ? 'text-destructive text-xs' : 'text-muted-foreground text-xs'}>
            {remaining > 0
              ? `Cần thêm ít nhất ${remaining} ký tự (tối thiểu ${MIN_REASON})`
              : `${trimmed.length} ký tự`}
          </p>
        </div>

        <div className='space-y-1.5'>
          <Label htmlFor='override-password'>Mật khẩu của bạn</Label>
          <PasswordInput
            id='override-password'
            autoComplete='current-password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit()
            }}
            aria-invalid={passwordError ? true : undefined}
          />
          {passwordError && <p className='text-destructive text-sm'>{passwordError}</p>}
          <p className='text-muted-foreground text-xs'>
            Nhập lại mật khẩu để xác nhận chính bạn chịu trách nhiệm cho quyết định này.
          </p>
        </div>

        <p className='text-sm font-medium text-amber-700 dark:text-amber-400'>
          Việc ghi đè được ghi vào nhật ký hệ thống kèm tên bạn và lý do.
        </p>

        <DialogFooter>
          <Button variant='outline' onClick={() => handleOpenChange(false)}>
            Huỷ
          </Button>
          <Button variant='destructive' disabled={!canSubmit} onClick={() => void submit()}>
            {verify.isPending ? 'Đang xác thực...' : 'Xác nhận ghi đè'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
