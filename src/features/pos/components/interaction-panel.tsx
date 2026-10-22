import { ShieldAlert, TriangleAlert } from 'lucide-react'
import type { InteractionOverrideInput } from '@/api/contract'
import { BeMissing } from '@/components/be-missing'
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
  /** Chế độ BE: ghi đè không gửi BE (R13) → hiện ghi chú. */
  beMode?: boolean
}

/** Hiện kết quả kiểm tra tương tác của giỏ. Quyết định chặn thanh toán nằm ở CartPanel. */
export function InteractionPanel({
  check,
  canSell,
  override,
  onOpenOverride,
  manualConfirmed,
  onManualConfirmedChange,
  beMode,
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
        {canSell && (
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

  if (check.warnings.length === 0) {
    return (
      <p className='text-muted-foreground text-sm'>
        Không phát hiện tương tác theo CSDL tương tác.
      </p>
    )
  }

  const majorFooter = (
    <Alert variant='destructive'>
      <ShieldAlert className='size-4' />
      <AlertTitle>
        {override
          ? 'Đã ghi đè cảnh báo nghiêm trọng'
          : 'Không thể thanh toán khi còn cảnh báo nghiêm trọng.'}
      </AlertTitle>
      <AlertDescription className='space-y-2'>
        {override && beMode ? (
          // R13: ghi đè chạy local, không gửi BE.
          <p>
            Lý do chỉ áp dụng tại máy này — <BeMissing>không lưu vào hoá đơn BE</BeMissing>.
          </p>
        ) : override ? (
          <p>Lý do đã được ghi nhận và sẽ lưu vào hoá đơn cùng nhật ký hệ thống.</p>
        ) : canSell && onOpenOverride ? (
          <p>Chỉ dược sĩ/quản lý ghi đè được, kèm lý do và nhập lại mật khẩu.</p>
        ) : null}
        {canSell && onOpenOverride && (
          <Button type='button' variant='outline' size='sm' onClick={onOpenOverride}>
            {override ? 'Xem / sửa ghi đè' : 'Ghi đè cảnh báo'}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )

  return <InteractionWarningList warnings={check.warnings} majorFooter={majorFooter} />
}
