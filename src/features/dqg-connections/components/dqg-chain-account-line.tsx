import { Link } from '@tanstack/react-router'
import { AlertTriangle, Building2 } from 'lucide-react'
import type { DqgChainAccount } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type Props = {
  /** Null/undefined = chuỗi chưa có tài khoản. */
  account?: DqgChainAccount | null
  /** Có quyền vào Cài đặt → Liên thông CSDL Dược (system-setting:read) thì hiện nút. */
  canOpenSettings: boolean
}

const frameClass = 'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm'

/** Khung tóm tắt tài khoản chuỗi: bình thường nổi bật nhẹ, cảnh báo khi chưa có hoặc đăng nhập lỗi. Nhập / đổi ở Cài đặt. */
export function DqgChainAccountLine({ account, canOpenSettings }: Props) {
  const settingsButton = canOpenSettings ? (
    <Button variant='outline' size='sm' asChild>
      <Link to='/settings/dqg'>Quản lý trong Cài đặt</Link>
    </Button>
  ) : null

  if (!account) {
    return (
      <div
        role='alert'
        data-tour='dqg-connections-chain-account'
        className={cn(frameClass, 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300')}
      >
        <div className='flex min-w-0 items-center gap-3'>
          <AlertTriangle className='size-4 shrink-0' />
          <p>
            Chưa có tài khoản CSDL Dược của chuỗi,{' '}
            {canOpenSettings ? 'vào Cài đặt để nhập.' : 'liên hệ Quản trị toàn hệ thống.'}
          </p>
        </div>
        {settingsButton}
      </div>
    )
  }

  if (account.status === 'LOGIN_FAILED') {
    return (
      <div
        role='alert'
        data-tour='dqg-connections-chain-account'
        className={cn(frameClass, 'border-destructive/40 bg-destructive/10 text-destructive')}
      >
        <div className='flex min-w-0 items-center gap-3'>
          <AlertTriangle className='size-4 shrink-0' />
          <div className='min-w-0'>
            <p>
              Tài khoản chuỗi đăng nhập lỗi, phiếu liên thông sẽ không gửi được.{' '}
              {canOpenSettings ? 'Cập nhật trong Cài đặt.' : 'Liên hệ Quản trị toàn hệ thống.'}
            </p>
            {account.lastLoginError && <p className='text-xs break-words'>{account.lastLoginError}</p>}
          </div>
        </div>
        {settingsButton}
      </div>
    )
  }

  return (
    <div data-tour='dqg-connections-chain-account' className={cn(frameClass, 'bg-muted/40')}>
      <div className='flex min-w-0 flex-wrap items-center gap-3'>
        <span className='bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-md'>
          <Building2 className='size-4' />
        </span>
        <div className='flex min-w-0 flex-col gap-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <span className='font-medium'>Tài khoản CSDL Dược của chuỗi</span>
            <span className='bg-background rounded border px-2 py-0.5 font-mono text-sm font-semibold'>
              {account.username ?? account.usernameMasked}
            </span>
          </div>
          <span className='flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400'>
            <span className='size-1.5 rounded-full bg-emerald-500' />
            Đăng nhập bình thường
          </span>
        </div>
      </div>
      {settingsButton}
    </div>
  )
}
