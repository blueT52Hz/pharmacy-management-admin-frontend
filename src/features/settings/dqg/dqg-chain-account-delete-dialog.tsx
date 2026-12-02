import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { DQG_ERROR_CHAIN_ACCOUNT_IN_USE, DQG_ERROR_CHAIN_ACCOUNT_SYNC_OPEN, type DqgChainAccount } from '@/api/contract'
import { useDeleteDqgChainAccount } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type Props = {
  onClose: () => void
  account: DqgChainAccount
}

/**
 * Xoá tài khoản CSDL Dược của chuỗi đã lưu trong hệ thống (không đụng tới tài khoản trên CSDL Dược).
 * Còn chi nhánh đang dùng thì chặn: chỉ giải thích và dẫn tới màn Kết nối chi nhánh để ngắt trước. Còn đợt đồng bộ thuốc
 * chạy / tạm dừng (BE báo lúc bấm xoá) cũng chặn, dẫn tới màn Đồng bộ thuốc để chạy xong hoặc dừng hẳn. Cha chỉ dựng hộp thoại
 * khi đang mở nên trạng thái luôn mới mỗi lần mở.
 */
export function DqgChainAccountDeleteDialog({ onClose, account }: Props) {
  const remove = useDeleteDqgChainAccount()
  // Nội dung BE khi chặn lúc bấm xoá (người khác vừa kết nối thêm chi nhánh sau khi trang tải).
  const [blockedByServer, setBlockedByServer] = useState<string | null>(null)
  const [syncOpen, setSyncOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inUse = account.branchCount > 0 || blockedByServer !== null

  const onDelete = async () => {
    setError(null)
    try {
      await remove.mutateAsync()
      toast.success('Đã xoá tài khoản CSDL Dược của chuỗi')
      onClose()
    } catch (e) {
      const err = getApiError(e)
      if (err?.code === DQG_ERROR_CHAIN_ACCOUNT_IN_USE) {
        setBlockedByServer(err.message ?? 'Còn chi nhánh đang kết nối CSDL Dược bằng tài khoản này.')
      } else if (err?.code === DQG_ERROR_CHAIN_ACCOUNT_SYNC_OPEN) {
        setSyncOpen(err.message ?? 'Đang có đợt đồng bộ thuốc chạy hoặc tạm dừng.')
      } else {
        setError(err?.message ?? 'Không xoá được tài khoản, vui lòng thử lại')
      }
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <DialogContent className='sm:max-w-md'>
        {syncOpen !== null ? (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle>Chưa xoá được tài khoản</DialogTitle>
              <DialogDescription>{syncOpen}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant='outline' onClick={onClose}>
                Đóng
              </Button>
              <Button asChild>
                <Link to='/drug-sync'>Đến màn Đồng bộ thuốc</Link>
              </Button>
            </DialogFooter>
          </>
        ) : inUse ? (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle>Chưa xoá được tài khoản</DialogTitle>
              <DialogDescription>
                {blockedByServer ??
                  `Còn ${account.branchCount} chi nhánh đang kết nối CSDL Dược bằng tài khoản này. Ngắt kết nối các chi nhánh trước, rồi quay lại xoá tài khoản.`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant='outline' onClick={onClose}>
                Đóng
              </Button>
              <Button asChild>
                <Link to='/dqg-connections'>Đến màn Kết nối chi nhánh</Link>
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader className='text-start'>
              <DialogTitle>Xoá tài khoản CSDL Dược của chuỗi?</DialogTitle>
              <DialogDescription>
                Chỉ xoá tài khoản <span className='font-mono'>{account.username ?? account.usernameMasked}</span> đang lưu
                trong hệ thống này. Tài khoản trên CSDL Dược không bị ảnh hưởng. Sau khi xoá, cần nhập tài khoản để đồng
                bộ thuốc, gửi phiếu và kết nối chi nhánh.
              </DialogDescription>
            </DialogHeader>
            {error && (
              <Alert variant='destructive'>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button variant='outline' disabled={remove.isPending} onClick={onClose}>
                Huỷ
              </Button>
              <Button variant='destructive' disabled={remove.isPending} onClick={() => void onDelete()}>
                {remove.isPending && <Loader2 className='size-4 animate-spin' />}
                Xoá tài khoản
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
