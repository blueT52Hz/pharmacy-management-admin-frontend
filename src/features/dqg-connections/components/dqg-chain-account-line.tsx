import { Link } from '@tanstack/react-router'
import { AlertTriangle, KeyRound } from 'lucide-react'
import type { DqgChainAccount } from '@/api/contract'
import { Alert, AlertDescription } from '@/components/ui/alert'

type Props = {
  /** Null/undefined = chuỗi chưa có tài khoản. */
  account?: DqgChainAccount | null
  /** Có quyền vào Cài đặt → Liên thông CSDL Dược (system-setting:read) thì hiện link. */
  canOpenSettings: boolean
}

const linkClass = 'text-primary font-medium underline-offset-4 hover:underline'

/** Tóm tắt tài khoản chuỗi: 1 dòng nhỏ, chỉ thành cảnh báo khi chưa có hoặc đăng nhập lỗi. Nhập / đổi ở Cài đặt. */
export function DqgChainAccountLine({ account, canOpenSettings }: Props) {
  const settingsLink = (label: string) =>
    canOpenSettings ? (
      <Link to='/settings/dqg' className={linkClass}>
        {label}
      </Link>
    ) : null

  if (!account) {
    return (
      <Alert
        data-tour='dqg-connections-chain-account'
        className='border-amber-500/40 bg-amber-500/10 py-2 text-amber-800 dark:text-amber-300'
      >
        <AlertTriangle />
        <AlertDescription className='text-inherit'>
          <p>
            Chưa có tài khoản CSDL Dược của chuỗi,{' '}
            {canOpenSettings ? 'vào Cài đặt để nhập.' : 'liên hệ Quản trị toàn hệ thống.'}{' '}
            {settingsLink('Quản lý trong Cài đặt')}
          </p>
        </AlertDescription>
      </Alert>
    )
  }

  if (account.status === 'LOGIN_FAILED') {
    return (
      <Alert variant='destructive' data-tour='dqg-connections-chain-account' className='py-2'>
        <AlertTriangle />
        <AlertDescription>
          <p>
            Tài khoản chuỗi đăng nhập lỗi, phiếu liên thông sẽ không gửi được.{' '}
            {canOpenSettings ? 'Cập nhật trong Cài đặt.' : 'Liên hệ Quản trị toàn hệ thống.'}{' '}
            {settingsLink('Quản lý trong Cài đặt')}
          </p>
          {account.lastLoginError && (
            <p className='text-xs break-words'>{account.lastLoginError}</p>
          )}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <p
      data-tour='dqg-connections-chain-account'
      className='text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-sm'
    >
      <KeyRound className='size-3.5' />
      <span>Dùng tài khoản chuỗi</span>
      <span className='text-foreground font-mono'>{account.username ?? account.usernameMasked}</span>
      {canOpenSettings && (
        <>
          <span>·</span>
          <Link to='/settings/dqg' className={linkClass}>
            Quản lý trong Cài đặt
          </Link>
        </>
      )}
    </p>
  )
}
