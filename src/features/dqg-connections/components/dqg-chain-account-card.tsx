import { Link } from '@tanstack/react-router'
import { Building2 } from 'lucide-react'
import type { DqgChainAccount } from '@/api/contract'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDateTime } from '@/features/dqg-queue/components/dqg-queue-columns'

type Props = {
  /** Null/undefined = chuỗi chưa có tài khoản. */
  account?: DqgChainAccount | null
  /** Có quyền vào Cài đặt → Liên thông CSDL Dược (system-setting:read) thì hiện link. */
  canOpenSettings: boolean
}

/** Tài khoản cơ sở chính: chỉ xem; nhập / đổi ở Cài đặt (spec 2026-12-01). */
export function DqgChainAccountCard({ account, canOpenSettings }: Props) {
  return (
    <Card data-tour='dqg-connections-chain-account'>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div className='space-y-1'>
          <CardTitle className='flex items-center gap-2 text-base'>
            <Building2 className='size-4' /> Tài khoản cơ sở chính (chuỗi)
          </CardTitle>
          {account && (
            <CardDescription>
              Dùng chung cho {account.branchCount} chi nhánh kiểu chuỗi nhà thuốc
            </CardDescription>
          )}
        </div>
        {canOpenSettings && (
          <Link
            to='/settings/dqg'
            className='text-primary text-sm font-medium underline-offset-4 hover:underline'
          >
            Quản lý trong Cài đặt
          </Link>
        )}
      </CardHeader>
      <CardContent className='text-sm'>
        {account ? (
          <>
            <span className='font-mono'>{account.username ?? account.usernameMasked}</span>
            <span className='text-muted-foreground'>
              {' '}· kết nối lúc {formatDateTime(account.connectedAt)}
            </span>
            {account.status === 'LOGIN_FAILED' && (
              <p className='text-destructive mt-2 break-words'>
                Đăng nhập CSDL Dược lỗi, việc gửi phiếu của các chi nhánh chuỗi đang tạm dừng
                {account.lastLoginError ? `: ${account.lastLoginError}` : '.'} Vào Cài đặt để nhập lại tài khoản.
              </p>
            )}
          </>
        ) : (
          <p>Chưa có tài khoản CSDL Dược của chuỗi.</p>
        )}
      </CardContent>
    </Card>
  )
}
