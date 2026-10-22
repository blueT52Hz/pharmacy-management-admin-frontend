import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { useBranches } from '@/api/hooks/use-branches'
import { isRealDomain } from '@/api/real-domains'
import { lastDaysRange } from '@/lib/date-range'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'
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
import { LowStockTab } from './components/low-stock-tab'
import { MovementSummaryTab } from './components/movement-summary-tab'
import {
  ALL_BRANCHES,
  BranchMultiSelect,
  BranchSingleSelect,
  DateRangeFilter,
  type DateRange,
} from './components/report-filters'
import { SalesTab } from './components/sales-tab'

const route = getRouteApi('/_authenticated/reports/')

export function Reports() {
  const canView = useCan('report:read')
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

type ReportTab = 'sales' | 'inventory' | 'expiring' | 'low-stock' | 'movement'

function ReportsContent() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  // report-stock thật: thêm 2 tab kho, 3 tab kho cần stock:read. Mock: 3 tab cũ, tab lạ về sales.
  const isBe = isRealDomain('report-stock')
  const canStock = useCan('stock:read')
  const canAll = useCanAccessAllBranches()
  const switcherId = useBranchStore((s) => s.selectedBranchId)
  const requested: ReportTab = search.tab ?? 'sales'
  const tab: ReportTab =
    !isBe && (requested === 'low-stock' || requested === 'movement') ? 'sales' : requested
  const stockMode = isBe && (tab === 'expiring' || tab === 'low-stock' || tab === 'movement')

  const { data: branches = [] } = useBranches()
  const [range, setRange] = useState<DateRange>(() => lastDaysRange(30))
  // Rỗng = chưa chọn gì = tất cả. Giao với danh sách hiện có để không giữ id cũ.
  const [picked, setPicked] = useState<string[]>([])
  // Chi nhánh các tab kho: null = chưa chọn tay, theo switcher.
  const [stockPick, setStockPick] = useState<string | null>(null)

  const allIds = branches.map((b) => b.id)
  const validPicked = picked.filter((id) => allIds.includes(id))
  const effective = validPicked.length > 0 ? validPicked : allIds
  // Chọn đủ mọi chi nhánh = không gửi branchIds, để server tự gộp theo quyền.
  const branchIds = effective.length === allIds.length ? undefined : effective

  // Chỉ 1 chi nhánh (PM) thì cố định, ẩn Select. Ngược lại: chọn tay > switcher > (ADMIN: toàn chuỗi).
  const onlyBranch = branches.length === 1 ? branches[0].id : null
  const pickedValid = stockPick === ALL_BRANCHES ? canAll : !!stockPick && allIds.includes(stockPick)
  const switcherValid = switcherId && allIds.includes(switcherId) ? switcherId : null
  const stockValue =
    onlyBranch ?? (pickedValid ? stockPick! : (switcherValid ?? (canAll ? ALL_BRANCHES : '')))
  // Sắp hết hàng không có toàn chuỗi: 'all' coi như chưa chọn (empty state).
  const lowStockValue = stockValue === ALL_BRANCHES ? '' : stockValue
  const stockBranchId = stockValue === ALL_BRANCHES ? undefined : stockValue || undefined

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => navigate({ search: { tab: v as ReportTab } })}
      className='space-y-4'
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <TabsList>
          <TabsTrigger value='sales'>Doanh thu</TabsTrigger>
          <TabsTrigger value='inventory'>Tồn kho</TabsTrigger>
          {(!isBe || canStock) && <TabsTrigger value='expiring'>Cận hạn</TabsTrigger>}
          {isBe && canStock && (
            <>
              <TabsTrigger value='low-stock'>Sắp hết hàng</TabsTrigger>
              <TabsTrigger value='movement'>Xuất nhập tồn</TabsTrigger>
            </>
          )}
        </TabsList>
        <div className='flex flex-wrap items-center gap-2'>
          {/* Khoảng ngày: doanh thu + xuất nhập tồn (dùng chung); tồn kho và cận hạn là ảnh chụp hiện tại. */}
          {(tab === 'sales' || tab === 'movement') && (
            <DateRangeFilter range={range} onChange={setRange} />
          )}
          {branches.length > 1 &&
            (stockMode ? (
              <BranchSingleSelect
                branches={branches}
                value={tab === 'low-stock' ? lowStockValue : stockValue}
                onChange={setStockPick}
                allowAll={canAll && tab !== 'low-stock'}
              />
            ) : (
              <BranchMultiSelect
                branches={branches}
                selected={effective}
                onChange={(ids) => setPicked(ids.length === allIds.length ? [] : ids)}
              />
            ))}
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
        {isBe && !canStock ? (
          <ForbiddenNotice what='báo cáo kho' />
        ) : (
          <ExpiringTab branchIds={branchIds} branchId={stockBranchId} />
        )}
      </TabsContent>
      <TabsContent value='low-stock'>
        {canStock ? (
          <LowStockTab branchId={lowStockValue || undefined} />
        ) : (
          <ForbiddenNotice what='báo cáo kho' />
        )}
      </TabsContent>
      <TabsContent value='movement'>
        {canStock ? (
          <MovementSummaryTab range={range} branchId={stockBranchId} />
        ) : (
          <ForbiddenNotice what='báo cáo kho' />
        )}
      </TabsContent>
    </Tabs>
  )
}
