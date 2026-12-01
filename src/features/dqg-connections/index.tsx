import { useDqgConnections } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { DqgModeBanner } from '@/features/dqg-queue/components/dqg-mode-banner'
import { DqgChainAccountLine } from './components/dqg-chain-account-line'
import { DqgConnectionsTable } from './components/dqg-connections-table'
import { DqgMappingIncompleteBanner } from './components/dqg-mapping-incomplete-banner'

const GUIDE_URL =
  'https://docs-sandbox.csdlduoc.com.vn/xac-thuc-bang-tai-khoan/'

/** Kết nối tài khoản CSDL Dược theo chi nhánh (tham khảo luồng KiotViet). */
export function DqgConnections() {
  const { data, isLoading, error } = useDqgConnections()
  const canOpenSettings = useCan('system-setting:read')
  // Vai trò chi nhánh không nhận tài khoản chuỗi từ BE → không hiện dòng tài khoản (tránh báo sai "Chưa có tài khoản").
  const allBranches = useCanAccessAllBranches()
  const anyConnected =
    data?.items.some((r) => r.status !== 'not_connected') ?? false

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
          <div data-tour='dqg-connections-header'>
            <h2 className='text-2xl font-bold tracking-tight'>
              Kết nối CSDL Dược
            </h2>
            <p className='text-muted-foreground'>
              Kết nối với tài khoản Cơ sở dữ liệu về dược để tự động liên thông
              dữ liệu theo quy định của Bộ Y tế.{' '}
              <a
                href={GUIDE_URL}
                target='_blank'
                rel='noreferrer'
                className='text-primary underline-offset-4 hover:underline'
              >
                Xem hướng dẫn
              </a>
            </p>
          </div>
        </div>
        <DqgModeBanner />
        {anyConnected && data && data.unmappedDrugCount > 0 && (
          <DqgMappingIncompleteBanner
            unmappedDrugCount={data.unmappedDrugCount}
          />
        )}
        {data && allBranches && (
          <DqgChainAccountLine account={data.chainAccount} canOpenSettings={canOpenSettings} />
        )}
        {error ? (
          <Alert variant='destructive'>
            <AlertTitle>Không tải được danh sách kết nối</AlertTitle>
            <AlertDescription>
              {getApiError(error)?.message ??
                'Đã có lỗi xảy ra, vui lòng thử lại.'}
            </AlertDescription>
          </Alert>
        ) : (
          <DqgConnectionsTable data={data} isLoading={isLoading} />
        )}
      </Main>
    </>
  )
}
