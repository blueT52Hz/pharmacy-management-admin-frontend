import { useBranches, useWorkingBranches } from '@/api/hooks/use-branches'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { DqgUnmappedBanner } from '@/components/dqg-unmapped-banner'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Analytics } from './components/analytics'
import { BranchBreakdown } from './components/branch-breakdown'
import { ExpiryAlerts } from './components/expiry-alerts'
import { Overview } from './components/overview'
import { dashboardDescription, isChainScope, scopeLabel } from './lib/dashboard-scope'

export function Dashboard() {
  const canViewReports = useCan('report:read')
  // Một phạm vi cho MỌI thẻ: chi nhánh đang chọn, hoặc Toàn chuỗi (chain-view-routes cho phép '/').
  const scope = useBranchViewScope()
  const { branches } = useWorkingBranches()
  // Kể cả chi nhánh đã ngừng: BE vẫn tính số liệu còn lại của chúng → cần tên để hiện.
  const { data: allBranches = [] } = useBranches()
  const label = scopeLabel(scope, branches)
  const chain = isChainScope(scope)

  return (
    <>
      <Header>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='space-y-6'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>Tổng quan</h1>
          <p className='text-muted-foreground'>{dashboardDescription(scope)}</p>
        </div>
        <DqgUnmappedBanner />
        {/* Chưa xác định chi nhánh: chưa gọi API nào (tránh ngầm gửi yêu cầu toàn chuỗi). */}
        {!scope.ready ? (
          <Skeleton className='h-80 w-full' />
        ) : (
          <>
            <Overview scope={scope} label={label} />
            {chain && <BranchBreakdown branches={branches} allBranches={allBranches} label={label} />}
            <ExpiryAlerts scope={scope} label={label} branches={allBranches} />
            {/* Doanh thu cần report:read, không có thì không gọi /reports. */}
            {canViewReports && <Analytics scope={scope} label={label} />}
          </>
        )}
      </Main>
    </>
  )
}
