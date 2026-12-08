import { useState } from 'react'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { ReportQueryGate } from '@/features/reports/components/report-query-gate'
import { useOcrStats } from './api/ocr-stats-api'
import { OcrStatsDailyChart } from './components/ocr-stats-daily-chart'
import { OcrStatsFilters, defaultStatsPeriod, type StatsPeriod } from './components/ocr-stats-filters'
import { OcrStatsModelTable } from './components/ocr-stats-model-table'
import { OcrStatsQuotaCard } from './components/ocr-stats-quota-card'
import { OcrStatsSummaryCards } from './components/ocr-stats-summary-cards'
import { OcrStatsUserTable } from './components/ocr-stats-user-table'

export function OcrStatsPage() {
  const canView = useCan('ocr-usage:read')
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
          <h2 className='text-2xl font-bold tracking-tight'>Thống kê OCR</h2>
          <p className='text-muted-foreground'>
            Chi phí request Google Vision và trích xuất bằng LLM, tính theo từng người dùng
          </p>
        </div>
        {canView ? <OcrStatsContent /> : <ForbiddenNotice what='thống kê OCR' />}
      </Main>
    </>
  )
}

type SelectedUser = { userId: string; fullName: string }

function OcrStatsContent() {
  const [period, setPeriod] = useState<StatsPeriod>(defaultStatsPeriod)
  const [user, setUser] = useState<SelectedUser | undefined>(undefined)
  const params = { from: period.from, to: period.to, userId: user?.userId }
  const { data, isLoading, error, refetch } = useOcrStats(params)

  // Người đang chọn có thể không có số liệu ở khoảng mới: vẫn giữ trong danh sách để ô chọn không trống.
  const listed = data?.users ?? []
  const users = user && !listed.some((u) => u.userId === user.userId) ? [user, ...listed] : listed

  return (
    <div className='space-y-4'>
      <OcrStatsFilters
        period={period}
        onPeriodChange={setPeriod}
        users={users}
        userId={user?.userId}
        onUserChange={setUser}
      />
      <ReportQueryGate isLoading={isLoading} error={error}>
        {data && (
          <div className='space-y-4'>
            <OcrStatsSummaryCards totals={data.totals} />
            <OcrStatsQuotaCard quota={data.visionQuota} />
            <OcrStatsDailyChart daily={data.daily} />
            <OcrStatsModelTable rows={data.byModel} />
            <OcrStatsUserTable rows={data.byUser} />
          </div>
        )}
      </ReportQueryGate>
      {!!error && (
        <Button variant='outline' size='sm' onClick={() => void refetch()}>
          Thử lại
        </Button>
      )}
    </div>
  )
}
