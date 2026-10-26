import { useEffect } from 'react'
import { Outlet, useRouterState } from '@tanstack/react-router'
import { isRealDomain } from '@/api/real-domains'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SkipToMain } from '@/components/skip-to-main'

type AuthenticatedLayoutProps = {
  children?: React.ReactNode
}

export function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  // Cầu nối danh mục (đợt 3) lỗi lúc beforeLoad thì chỉ ghi cờ — toast ở đây khi <Toaster> đã mount.
  useEffect(() => {
    if (!isRealDomain('product')) return
    void import('@/mocks/bridge/catalog-bridge').then((m) => m.showCatalogBridgeFailure())
  }, [])
  // Màn bán hàng chạy toàn trang như KiotViet: không sidebar, không header quản trị.
  const fullscreen = useRouterState({
    select: (s) => s.location.pathname.startsWith('/pos'),
  })
  if (fullscreen) return <>{children ?? <Outlet />}</>
  return (
    <SearchProvider>
      <LayoutProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <SkipToMain />
          <AppSidebar />
          <SidebarInset
            className={cn(
              // Set content container, so we can use container queries
              '@container/content',

              // If layout is fixed, set the height
              // to 100svh to prevent overflow
              'has-data-[layout=fixed]:h-svh',

              // If layout is fixed and sidebar is inset,
              // set the height to 100svh - spacing (total margins) to prevent overflow
              'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
            )}
          >
            {children ?? <Outlet />}
          </SidebarInset>
        </SidebarProvider>
      </LayoutProvider>
    </SearchProvider>
  )
}
