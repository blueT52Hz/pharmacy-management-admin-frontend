import { useNavigate } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import type { DqgConnectResult } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type Props = {
  result?: DqgConnectResult
  onOpenChange: (open: boolean) => void
}

/** KiotViet: "Đã kết nối tài khoản CSDL Dược" → "Liên kết thuốc ngay" / "Để sau". */
export function DqgConnectSuccessDialog({ result, onOpenChange }: Props) {
  const navigate = useNavigate()
  if (!result) return null
  const needsMapping = result.unmappedDrugCount > 0
  const branchId = result.connection.branchId

  const goMapping = () => {
    onOpenChange(false)
    navigate({ to: '/dqg-mapping' })
  }
  const goQueue = () => {
    onOpenChange(false)
    navigate({ to: '/dqg-queue', search: { branchId } })
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='items-center text-center'>
          <CircleCheck className='size-12 text-green-600' />
          <DialogTitle>Đã kết nối tài khoản CSDL Dược</DialogTitle>
          <DialogDescription>{result.connection.branchName}</DialogDescription>
        </DialogHeader>
        <ul className='list-disc space-y-1 ps-5 text-sm'>
          {result.skippedCount > 0 && (
            <li>
              {result.skippedCount} chứng từ phát sinh trước thời điểm kết nối được đánh dấu
              "Ngoài phạm vi liên thông".
            </li>
          )}
          {result.openingBalance && (
            <li>
              Đã tạo phiếu tồn đầu kỳ ({result.openingBalance.lineCount} dòng) trong nhật ký
              liên thông.
            </li>
          )}
          {result.openingBalanceSkippedEmpty && (
            <li>
              Kho chi nhánh đang trống, không gửi phiếu tồn đầu. Hàng nhập sau sẽ gửi bằng phiếu
              nhập.
            </li>
          )}
          {result.openingBalanceAlreadySent && (
            <li>
              Chi nhánh đã đẩy tồn đầu kỳ ở lần kết nối trước — không đẩy lại để tránh nhân đôi
              tồn trên CSDL Dược.
            </li>
          )}
          {needsMapping ? (
            <li className='text-amber-700 dark:text-amber-400'>
              Còn {result.unmappedDrugCount} thuốc chưa ghép mã — giao dịch chứa các thuốc này
              chưa gửi được.
            </li>
          ) : (
            <li>Danh mục thuốc đã ghép mã đầy đủ. Giao dịch mới sẽ được liên thông.</li>
          )}
        </ul>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Để sau
          </Button>
          {needsMapping ? (
            <Button onClick={goMapping}>Liên kết thuốc ngay</Button>
          ) : (
            <Button onClick={goQueue}>Xem nhật ký liên thông</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
