import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DqgScanButton } from './components/dqg-scan-button'
import { DqgModeBanner } from './components/dqg-mode-banner'
import { DqgQueueTable } from './components/dqg-queue-table'

export function DqgQueue({ initialBranchId }: { initialBranchId?: string }) {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div data-tour='dqg-queue-header'>
            <h2 className='text-2xl font-bold tracking-tight'>Nhật ký liên thông</h2>
            <p className='text-muted-foreground'>
              Hàng đợi chứng từ gửi lên CSDL Dược Quốc gia. Một chứng từ chỉ nên gửi
              một lần: nghi ngờ thì tra trạng thái, đừng gửi lại.
            </p>
          </div>
          <DqgScanButton />
        </div>
        <DqgModeBanner />
        {/* key: đổi branchId trên URL thì khởi tạo lại bộ lọc. */}
        <DqgQueueTable key={initialBranchId ?? 'all'} initialBranchId={initialBranchId} />
      </Main>
    </>
  )
}
