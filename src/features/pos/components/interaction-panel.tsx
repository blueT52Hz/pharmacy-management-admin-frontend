import { ShieldAlert, TriangleAlert } from 'lucide-react'
import type { InteractionOverrideInput } from '@/api/contract'
import { Alert,AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { InteractionWarningList } from '@/components/interaction-warning-list'
import type { InteractionCheck } from '../lib/use-interaction-check'

type Props = {
  check: InteractionCheck
  canSell: boolean
  /** Ghi đè hiện có VÀ còn bao phủ mọi cảnh báo major hiện tại. */
  override?: InteractionOverrideInput
  /** Có thì hiện nút ghi đè (chỉ vai bán được). */
  onOpenOverride?: () => void
  manualConfirmed: boolean
  onManualConfirmedChange: (v: boolean) => void
  /** BE thật: ghi đè = dược sĩ duyệt bằng tài khoản dược sĩ; không kiểm tra được cũng phải duyệt (không dùng ô tick). */
  realMode?: boolean
}

/** Hiện kết quả kiểm tra tương tác của giỏ. Quyết định chặn thanh toán nằm ở CartPanel. */
export function InteractionPanel({
  check,
  canSell,
  override,
  onOpenOverride,
  manualConfirmed,
  onManualConfirmedChange,
  realMode = false,
}: Props) {
  if (check.status === 'empty') return null

  if (check.status === 'checking') {
    return (
      <p className='text-muted-foreground flex items-center gap-2 text-sm'>
        <ShieldAlert className='size-4' /> Đang kiểm tra tương tác thuốc...
      </p>
    )
  }

  // API lỗi: KHÔNG im lặng bỏ qua, cũng KHÔNG chặn bán — dược sĩ tự xác nhận.
  if (check.status === 'failed') {
    return (
      <div className='space-y-2 rounded-md border border-amber-500/60 bg-amber-500/10 p-3 text-sm'>
        <p className='flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300'>
          <TriangleAlert className='size-4' /> Không kiểm tra được tương tác thuốc
        </p>
        <p className='text-muted-foreground'>
          Hệ thống không trả được kết quả. Hãy tự đối chiếu các thuốc trong giỏ
          trước khi bán.
        </p>
        {canSell && realMode && onOpenOverride && (
          override ? (
            <p className='font-medium text-emerald-700 dark:text-emerald-400'>
              Dược sĩ {override.approverName} đã xác nhận kiểm tra thủ công.
            </p>
          ) : (
            <Button type='button' variant='outline' size='sm' onClick={onOpenOverride}>
              Dược sĩ xác nhận đã kiểm tra thủ công
            </Button>
          )
        )}
        {canSell && !realMode && (
          <div className='flex items-center gap-2'>
            <Checkbox
              id='interaction-manual-check'
              checked={manualConfirmed}
              onCheckedChange={(v) => onManualConfirmedChange(v === true)}
            />
            <Label htmlFor='interaction-manual-check'>
              Dược sĩ đã kiểm tra thủ công
            </Label>
          </div>
        )}
      </div>
    )
  }

  const unchecked = check.unchecked.length > 0 && (
    <p className='text-muted-foreground text-xs'>
      Chưa kiểm tra được đầy đủ (không có cảnh báo không có nghĩa là an toàn):{' '}
      {check.unchecked.map((u) => `${u.drugName} — ${u.reason}`).join('; ')}
    </p>
  )

  if (check.warnings.length === 0) {
    return (
      <div className='space-y-1'>
        <p className='text-muted-foreground text-sm'>Không phát hiện tương tác theo CSDL tương tác.</p>
        {unchecked}
      </div>
    )
  }

  const majorFooter = (
    <Alert variant='destructive'>
      <ShieldAlert className='size-4' />
      <AlertTitle>
        {override
          ? realMode
            ? `Dược sĩ ${override.approverName ?? ''} đã duyệt cảnh báo nghiêm trọng`
            : 'Đã ghi đè cảnh báo nghiêm trọng'
          : 'Không thể thanh toán khi còn cảnh báo nghiêm trọng.'}
      </AlertTitle>
      <AlertDescription className='space-y-2'>
        {override ? (
          <p>Lý do đã được ghi nhận và sẽ lưu vào hoá đơn cùng nhật ký hệ thống.</p>
        ) : canSell && onOpenOverride ? (
          <p>
            {realMode
              ? 'Cần dược sĩ duyệt: dược sĩ nhập tài khoản, mật khẩu của mình và lý do.'
              : 'Chỉ dược sĩ/quản lý ghi đè được, kèm lý do và nhập lại mật khẩu.'}
          </p>
        ) : null}
        {canSell && onOpenOverride && (
          <Button type='button' variant='outline' size='sm' onClick={onOpenOverride}>
            {realMode ? (override ? 'Duyệt lại' : 'Dược sĩ duyệt') : override ? 'Xem / sửa ghi đè' : 'Ghi đè cảnh báo'}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )

  return (
    <div className='space-y-2'>
      <InteractionWarningList warnings={check.warnings} majorFooter={majorFooter} />
      {unchecked}
    </div>
  )
}
