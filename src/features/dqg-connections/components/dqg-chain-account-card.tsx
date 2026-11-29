import { Building2 } from 'lucide-react'
import type { DqgChainAccount } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDateTime } from '@/features/dqg-queue/components/dqg-queue-columns'

type Props = {
  account: DqgChainAccount
  /** Có = hiện nút đổi mật khẩu (cần dqg:connect + phạm vi chi nhánh ALL). */
  onChangePassword?: () => void
}

/** Tài khoản cơ sở chính: một tài khoản đẩy dữ liệu cho mọi chi nhánh thành viên (spec tr.24). */
export function DqgChainAccountCard({ account, onChangePassword }: Props) {
  return (
    <Card data-tour='dqg-connections-chain-account'>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div className='space-y-1'>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Building2 className='size-4' /> Tài khoản cơ sở chính (chuỗi)
          </CardTitle>
          <CardDescription>
            Dùng chung cho {account.branchCount} chi nhánh kiểu chuỗi nhà thuốc
          </CardDescription>
        </div>
        {onChangePassword && (
          <Button size='sm' variant='outline' onClick={onChangePassword}>
            Đổi mật khẩu
          </Button>
        )}
      </CardHeader>
      <CardContent className='text-sm'>
        <span className='font-mono'>{account.usernameMasked}</span>
        <span className='text-muted-foreground'>
          {' '}· kết nối lúc {formatDateTime(account.connectedAt)}
        </span>
        {account.status === 'LOGIN_FAILED' && (
          <p className='text-destructive mt-2 break-words'>
            Đăng nhập CSDL Dược lỗi, việc gửi phiếu của các chi nhánh chuỗi đang tạm dừng
            {account.lastLoginError ? `: ${account.lastLoginError}` : '.'} Hãy đổi mật khẩu để đăng nhập lại.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
