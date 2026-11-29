import { Info } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { AuditLogsBeTable } from './components/audit-logs-be-table'
import { AuditLogsTable } from './components/audit-logs-table'

export function AuditLogs() {
  const canView = useCan('audit-log:read')
  // Domain `audit-log` thật: bảng cursor riêng; mock toàn phần giữ bảng phân trang số.
  const realMode = isRealDomain('audit-log')
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='audit-logs-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Nhật ký thao tác</h2>
          <p className='text-muted-foreground'>
            Ai đã đổi gì, lúc nào. Tên đối tượng được lưu đúng như lúc xảy ra.
          </p>
        </div>
        {canView ? (
          <>
            {/* Nói rõ phạm vi để người dùng không đi tìm biến động tồn ở đây rồi tưởng hệ thống thiếu. */}
            <div data-tour='audit-logs-scope-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              {realMode ? (
                <p>
                  Nhật ký ghi mọi thao tác thay đổi dữ liệu: bán hàng, nhập hàng, kho, hàng hoá, bảng giá, danh mục,
                  chi nhánh, người dùng, vai trò. Quản lý chi nhánh chỉ thấy dòng thuộc chi nhánh mình (không thấy
                  thao tác toàn chuỗi). Tìm theo từ khoá cần chọn khoảng ngày tối đa 90 ngày.
                </p>
              ) : (
                <p>
                  Nhật ký này ghi thay đổi danh mục và chuyển trạng thái phiếu.
                  Biến động tồn kho được ghi riêng trong sổ kho của từng lô.
                </p>
              )}
            </div>
            {realMode ? <AuditLogsBeTable /> : <AuditLogsTable />}
          </>
        ) : (
          <ForbiddenNotice what='nhật ký thao tác' />
        )}
      </Main>
    </>
  )
}
