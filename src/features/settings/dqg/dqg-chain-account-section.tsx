import { useState } from 'react'
import { Building2 } from 'lucide-react'
import { useDqgConnections } from '@/api/hooks/use-dqg-connections'
import { useCanAccessAllBranches } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime } from '@/features/dqg-queue/components/dqg-queue-columns'
import { DqgChainAccountDeleteDialog } from './dqg-chain-account-delete-dialog'
import { DqgChainAccountDialog } from './dqg-chain-account-dialog'

/** Khối "Tài khoản CSDL Dược của chuỗi" ở Cài đặt → Liên thông CSDL Dược. Chỉ SUPER_ADMIN (canManage) được nhập / đổi. */
export function DqgChainAccountSection() {
  const { data, error } = useDqgConnections()
  // BE chỉ trả tài khoản chuỗi cho phạm vi toàn chuỗi; vai trò chi nhánh không thấy khối này (tránh báo sai "Chưa có tài khoản").
  const allBranches = useCanAccessAllBranches()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (!allBranches) return null
  if (error) {
    return (
      <p className='text-destructive text-sm'>
        {getApiError(error)?.message ?? 'Không tải được tài khoản CSDL Dược của chuỗi'}
      </p>
    )
  }
  if (!data) return <p className='text-muted-foreground text-sm'>Đang tải tài khoản CSDL Dược...</p>

  const account = data.chainAccount
  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div className='space-y-1'>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Building2 className='size-4' /> Tài khoản CSDL Dược của chuỗi
          </CardTitle>
          <CardDescription>Một tài khoản dùng chung cho mọi chi nhánh kết nối kiểu chuỗi.</CardDescription>
        </div>
        {data.canManage && (
          <div className='flex shrink-0 gap-2'>
            {account && (
              <Button size='sm' variant='outline' className='text-destructive' onClick={() => setDeleting(true)}>
                Xoá tài khoản
              </Button>
            )}
            <Button size='sm' variant='outline' onClick={() => setEditing(true)}>
              {account ? 'Thay đổi' : 'Nhập tài khoản'}
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className='space-y-2 text-sm'>
        {account ? (
          <>
            <div>
              <span className='font-mono'>{account.username ?? account.usernameMasked}</span>
              <span className='text-muted-foreground'> · kết nối lúc {formatDateTime(account.connectedAt)}</span>
            </div>
            <div className='text-muted-foreground'>{account.branchCount} chi nhánh đang dùng</div>
            {account.status === 'LOGIN_FAILED' ? (
              <Alert variant='destructive'>
                <AlertDescription>
                  Đăng nhập CSDL Dược lỗi, việc gửi phiếu của các chi nhánh chuỗi đang tạm dừng
                  {account.lastLoginError ? `: ${account.lastLoginError}` : '.'}
                  {data.canManage && ' Bấm Thay đổi để nhập lại tài khoản.'}
                </AlertDescription>
              </Alert>
            ) : (
              <div className='text-green-600 dark:text-green-500'>Đăng nhập bình thường</div>
            )}
          </>
        ) : (
          <>
            <p>Chưa có tài khoản CSDL Dược</p>
            {!data.canManage && (
              <p className='text-muted-foreground'>Liên hệ Quản trị toàn hệ thống để nhập tài khoản.</p>
            )}
          </>
        )}
      </CardContent>
      {data.canManage && <DqgChainAccountDialog open={editing} onOpenChange={setEditing} account={account} />}
      {data.canManage && account && deleting && (
        <DqgChainAccountDeleteDialog account={account} onClose={() => setDeleting(false)} />
      )}
    </Card>
  )
}
