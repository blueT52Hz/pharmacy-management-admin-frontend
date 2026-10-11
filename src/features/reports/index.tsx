import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { useBranches } from '@/api/hooks/use-branches'
import { lastDaysRange } from '@/lib/date-range'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ExpiringTab } from './components/expiring-tab'
import { InventoryTab } from './components/inventory-tab'
import {
  BranchMultiSelect,
  DateRangeFilter,
  type DateRange,
} from './components/report-filters'
import { SalesTab } from './components/sales-tab'

const route = getRouteApi('/_authenticated/reports/')

export function Reports() {
  const canView = useCan('report:view')
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Báo cáo</h2>
          <p className='text-muted-foreground'>
            Doanh thu, tồn kho và hàng cận hạn, gộp theo chi nhánh bạn được xem
          </p>
        </div>
        {/* Chặn ngay ở UI để không gọi /reports khi chắc chắn bị 403; handler vẫn là lớp chặn thật. */}
        {canView ? (
          <ReportsContent />
        ) : (
          <ForbiddenNotice what='báo cáo' />
        )}
      </Main>
    </>
  )
}

function ReportsContent() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const tab = search.tab ?? 'sales'

  const { data: branches = [] } = useBranches()
  const [range, setRange] = useState<DateRange>(() => lastDaysRange(30))
  // Rỗng = chưa chọn gì = tất cả. Giao với danh sách hiện có để không giữ id cũ.
  const [picked, setPicked] = useState<string[]>([])

  const allIds = branches.map((b) => b.id)
  const validPicked = picked.filter((id) => allIds.includes(id))
  const effective = validPicked.length > 0 ? validPicked : allIds
  // Chọn đủ mọi chi nhánh = không gửi branchIds, để server tự gộp theo quyền.
  const branchIds = effective.length === allIds.length ? undefined : effective

  return (
    <Tabs
      value={tab}
      onValueChange={(v) =>
        navigate({ search: { tab: v as 'sales' | 'inventory' | 'expiring' } })
      }
      className='space-y-4'
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <TabsList>
          <TabsTrigger value='sales'>Doanh thu</TabsTrigger>
          <TabsTrigger value='inventory'>Tồn kho</TabsTrigger>
          <TabsTrigger value='expiring'>Cận hạn</TabsTrigger>
        </TabsList>
        <div className='flex flex-wrap items-center gap-2'>
          {/* Khoảng ngày chỉ có nghĩa với doanh thu; tồn kho và cận hạn là ảnh chụp hiện tại. */}
          {tab === 'sales' && <DateRangeFilter range={range} onChange={setRange} />}
          {branches.length > 1 && (
            <BranchMultiSelect
              branches={branches}
              selected={effective}
              onChange={(ids) => setPicked(ids.length === allIds.length ? [] : ids)}
            />
          )}
        </div>
      </div>

      <TabsContent value='sales'>
        <SalesTab
          range={range}
          branchIds={branchIds}
          branchCount={effective.length}
          onRangeChange={setRange}
        />
      </TabsContent>
      <TabsContent value='inventory'>
        <InventoryTab branchIds={branchIds} />
      </TabsContent>
      <TabsContent value='expiring'>
        <ExpiringTab branchIds={branchIds} />
      </TabsContent>
    </Tabs>
  )
}
