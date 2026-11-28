import { useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { useBranches } from '@/api/hooks/use-branches'
import { useEndOfDayReport } from '@/api/hooks/use-reports'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { todayIso } from '@/lib/format-display'
import { ConfigDrawer } from '@/components/config-drawer'
import { DateInput } from '@/components/date-input'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { BranchMultiSelect } from '@/features/reports/components/report-filters'
import { ReportQueryGate } from '@/features/reports/components/report-query-gate'
import { shiftDate } from './end-of-day-calc'
import { EndOfDayContent } from './end-of-day-content'

/**
 * Màn "Báo cáo cuối ngày" (BE Đợt 4, `GET /reports/end-of-day`): chốt két một ngày — thu/hoàn theo hình thức, chi
 * NCC, nhập hàng, top sản phẩm, thực thu theo nhân viên. Quyền `report:read` (ADMIN + PM; PM chỉ chi nhánh mình).
 */
export function EndOfDayReportPage() {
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
          <h2 className='text-2xl font-bold tracking-tight'>Báo cáo cuối ngày</h2>
          <p className='text-muted-foreground'>Chốt két: tiền thu, hoàn, chi nhà cung cấp trong một ngày</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='báo cáo' />
        ) : !isRealDomain('report') ? (
          <Alert>
            <AlertTitle>Màn này cần dữ liệu báo cáo thật</AlertTitle>
            <AlertDescription>Bật domain `report` (VITE_REAL_DOMAINS) để xem báo cáo cuối ngày từ hệ thống.</AlertDescription>
          </Alert>
        ) : (
          <EndOfDayBody />
        )}
      </Main>
    </>
  )
}

function EndOfDayBody() {
  const today = todayIso()
  const [date, setDate] = useState(today)
  const { data: branches = [] } = useBranches()
  // Rỗng = tất cả. Giao với danh sách hiện có để không giữ id cũ (đổi tài khoản, chi nhánh bị ngừng).
  const [picked, setPicked] = useState<string[]>([])
  const allIds = branches.map((b) => b.id)
  const valid = picked.filter((id) => allIds.includes(id))
  const effective = valid.length > 0 ? valid : allIds
  // Đủ mọi chi nhánh = không gửi branchIds, server tự gộp theo quyền.
  const branchIds = effective.length === allIds.length ? undefined : effective

  const { data, isLoading, isFetching, error } = useEndOfDayReport({ date, branchIds })

  return (
    <>
      <div className='flex flex-wrap items-center gap-2'>
        <Button variant='outline' size='icon' className='size-8' aria-label='Ngày trước' onClick={() => setDate(shiftDate(date, -1))}>
          <ChevronLeft className='size-4' />
        </Button>
        <DateInput
          aria-label='Ngày'
          size='sm'
          className='w-36'
          value={date}
          max={today}
          // Gõ dở / ngày tương lai: bỏ qua, không gọi API (BE trả 1002).
          onChange={(v) => v && v <= today && setDate(v)}
        />
        <Button
          variant='outline'
          size='icon'
          className='size-8'
          aria-label='Ngày sau'
          disabled={date >= today}
          onClick={() => setDate(shiftDate(date, 1))}
        >
          <ChevronRight className='size-4' />
        </Button>
        <Button variant={date === today ? 'default' : 'outline'} size='sm' onClick={() => setDate(today)}>
          Hôm nay
        </Button>
        {branches.length > 1 && <BranchMultiSelect branches={branches} selected={effective} onChange={setPicked} />}
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
      </div>

      <ReportQueryGate isLoading={isLoading} error={error}>
        {data && <EndOfDayContent report={data} onToday={date === today ? undefined : () => setDate(today)} />}
      </ReportQueryGate>
    </>
  )
}
