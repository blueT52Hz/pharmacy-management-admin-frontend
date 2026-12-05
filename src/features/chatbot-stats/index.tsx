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
import { useChatbotStats } from './api/chatbot-stats-api'
import { ChatbotStatsDailyChart } from './components/chatbot-stats-daily-chart'
import { ChatbotStatsDislikedList } from './components/chatbot-stats-disliked-list'
import { ChatbotStatsFilters, defaultStatsPeriod, type StatsPeriod } from './components/chatbot-stats-filters'
import { ChatbotStatsModelTable } from './components/chatbot-stats-model-table'
import { ChatbotStatsSummaryCards } from './components/chatbot-stats-summary-cards'
import { ChatbotStatsUserTable } from './components/chatbot-stats-user-table'

export function ChatbotStatsPage() {
  const canView = useCan('assistant-usage:read')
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
          <h2 className='text-2xl font-bold tracking-tight'>Thống kê chatbot</h2>
          <p className='text-muted-foreground'>Chi phí, token, mức sử dụng và đánh giá câu trả lời trên toàn hệ thống</p>
        </div>
        {canView ? <ChatbotStatsContent /> : <ForbiddenNotice what='thống kê chatbot' />}
      </Main>
    </>
  )
}

type SelectedUser = { userId: string; fullName: string }

function ChatbotStatsContent() {
  const [period, setPeriod] = useState<StatsPeriod>(defaultStatsPeriod)
  const [user, setUser] = useState<SelectedUser | undefined>(undefined)
  const [page, setPage] = useState(1)
  const params = { from: period.from, to: period.to, userId: user?.userId }
  const { data, isLoading, error, refetch } = useChatbotStats(params)

  // Người đang chọn có thể không có số liệu ở khoảng mới: vẫn giữ trong danh sách để ô chọn không trống.
  const listed = data?.users ?? []
  const users = user && !listed.some((u) => u.userId === user.userId) ? [user, ...listed] : listed

  return (
    <div className='space-y-4'>
      <ChatbotStatsFilters
        period={period}
        onPeriodChange={(next) => {
          setPeriod(next)
          setPage(1)
        }}
        users={users}
        userId={user?.userId}
        onUserChange={(next) => {
          setUser(next)
          setPage(1)
        }}
      />
      <ReportQueryGate isLoading={isLoading} error={error}>
        {data && (
          <div className='space-y-4'>
            <ChatbotStatsSummaryCards totals={data.totals} />
            <ChatbotStatsDailyChart daily={data.daily} />
            <ChatbotStatsModelTable rows={data.byModel} />
            <ChatbotStatsUserTable rows={data.byUser} />
            <ChatbotStatsDislikedList params={params} page={page} onPageChange={setPage} />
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
