import { useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { isRealDomain } from '@/api/real-domains'
import { lastDaysRange } from '@/lib/date-range'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ExpiringTab } from './components/expiring-tab'
import { InventoryTab } from './components/inventory-tab'
import { LowStockByBranch, LowStockTab } from './components/low-stock-tab'
import { MovementSummaryTab } from './components/movement-summary-tab'
import {
  ALL_BRANCHES,
  BranchMultiSelect,
  BranchSingleSelect,
  DateRangeFilter,
  type DateRange,
} from './components/report-filters'
import { SalesTab } from './components/sales-tab'
import { useReportBranchFilter } from './report-branch-filter'
import { reportsDescription } from './reports-scope'

const route = getRouteApi('/_authenticated/reports/')

export function Reports() {
  const canView = useCan('report:read')
  const scope = useBranchViewScope()
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='reports-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Báo cáo</h2>
          <p className='text-muted-foreground'>{reportsDescription(scope)}</p>
        </div>
        {/* Chặn ngay ở UI để không gọi /reports khi chắc chắn bị 403; handler vẫn là lớp chặn thật. */}
        {!canView ? (
          <ForbiddenNotice what='báo cáo' />
        ) : !scope.ready ? (
          // Chưa xác định chi nhánh: chưa gọi API (tránh ngầm gửi yêu cầu toàn chuỗi).
          <Skeleton className='h-72 w-full' />
        ) : (
          // key: đổi phạm vi (chi nhánh / Toàn chuỗi) → bỏ lựa chọn chi nhánh tay, về mặc định của phạm vi mới.
          <ReportsContent key={scope.branchId ?? 'chain'} />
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
  // Phạm vi đang xem (đã sẵn sàng — Reports chặn khi chưa): Toàn chuỗi (null) → mặc định gộp cả chuỗi; chi nhánh →
  // mặc định chi nhánh đó.
  const { branchId: scopeBranchId } = useBranchViewScope()
  const chain = scopeBranchId === null
  const requested: ReportTab = search.tab ?? 'sales'
  const tab: ReportTab =
    !isBe && (requested === 'low-stock' || requested === 'movement') ? 'sales' : requested
  const stockMode = isBe && (tab === 'expiring' || tab === 'low-stock' || tab === 'movement')

  const [range, setRange] = useState<DateRange>(() => lastDaysRange(30))
  // Lọc chi nhánh theo phạm vi (dùng chung với Cuối ngày / Nhân viên / NCC): chưa chọn tay → Toàn chuỗi gộp cả chuỗi,
  // chế độ chi nhánh gửi ngay chi nhánh đang xem.
  const { branches, effective, branchIds, setPicked } = useReportBranchFilter(scopeBranchId)
  // Chi nhánh các tab kho: null = chưa chọn tay, theo phạm vi đang xem.
  const [stockPick, setStockPick] = useState<string | null>(null)
  const allIds = branches.map((b) => b.id)

  // Chỉ 1 chi nhánh (PM) thì cố định, ẩn Select. Ngược lại: chọn tay > phạm vi đang xem (Toàn chuỗi → 'all').
  const onlyBranch = branches.length === 1 ? branches[0].id : null
  const pickedValid = stockPick === ALL_BRANCHES ? canAll : !!stockPick && allIds.includes(stockPick)
  const scopeValid = scopeBranchId && allIds.includes(scopeBranchId) ? scopeBranchId : null
  const scopeDefault = chain && canAll ? ALL_BRANCHES : (scopeValid ?? (canAll ? ALL_BRANCHES : ''))
  const stockValue = onlyBranch ?? (pickedValid ? stockPick! : scopeDefault)
  const stockBranchId = stockValue === ALL_BRANCHES ? undefined : stockValue || undefined

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => navigate({ search: { tab: v as ReportTab } })}
      className='space-y-4'
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <TabsList data-tour='reports-tabs'>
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
        <div data-tour='reports-filters' className='flex flex-wrap items-center gap-2'>
          {/* Khoảng ngày: doanh thu + xuất nhập tồn (dùng chung); tồn kho và cận hạn là ảnh chụp hiện tại. */}
          {(tab === 'sales' || tab === 'movement') && (
            <DateRangeFilter range={range} onChange={setRange} />
          )}
          {branches.length > 1 &&
            (stockMode ? (
              <BranchSingleSelect
                branches={branches}
                value={stockValue}
                onChange={setStockPick}
                allowAll={canAll}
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

      <TabsContent value='sales' data-tour='reports-content'>
        <SalesTab
          range={range}
          branchIds={branchIds}
          branchCount={effective.length}
          onRangeChange={setRange}
        />
      </TabsContent>
      <TabsContent value='inventory' data-tour='reports-content'>
        <InventoryTab branchIds={branchIds} />
      </TabsContent>
      <TabsContent value='expiring' data-tour='reports-content'>
        {isBe && !canStock ? (
          <ForbiddenNotice what='báo cáo kho' />
        ) : (
          <ExpiringTab branchIds={branchIds} branchId={stockBranchId} />
        )}
      </TabsContent>
      <TabsContent value='low-stock' data-tour='reports-content'>
        {!canStock ? (
          <ForbiddenNotice what='báo cáo kho' />
        ) : stockValue === ALL_BRANCHES ? (
          // BE chỉ tính dưới ngưỡng cho MỘT chi nhánh (ngưỡng riêng từng chi nhánh) → Toàn chuỗi chia theo chi nhánh.
          <LowStockByBranch branches={branches} />
        ) : (
          <LowStockTab branchId={stockValue || undefined} />
        )}
      </TabsContent>
      <TabsContent value='movement' data-tour='reports-content'>
        {canStock ? (
          <MovementSummaryTab range={range} branchId={stockBranchId} />
        ) : (
          <ForbiddenNotice what='báo cáo kho' />
        )}
      </TabsContent>
    </Tabs>
  )
}
