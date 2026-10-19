import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { DqgUnmappedBanner } from '@/components/dqg-unmapped-banner'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Analytics } from './components/analytics'
import { ExpiryAlerts } from './components/expiry-alerts'
import { Overview } from './components/overview'

export function Dashboard() {
  const canViewReports = useCan('report:read')

  return (
    <>
      <Header>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='space-y-4'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>Tổng quan</h1>
          <p className='text-muted-foreground'>
            Tình hình vận hành của chi nhánh đang chọn
          </p>
        </div>
        <DqgUnmappedBanner />
        <Overview />
        <ExpiryAlerts />
        {/* Doanh thu cần report:read, không có thì không gọi /reports. */}
        {canViewReports && <Analytics />}
      </Main>
    </>
  )
}
