import { Outlet } from '@tanstack/react-router'
import { Contact, Headset, Landmark, Package, Palette, ScanText, ShoppingCart, Sparkles, Link2, Wrench, UserCog } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { SidebarNav } from './components/sidebar-nav'

const sidebarNavItems = [
  {
    page: 'profile' as const,
    title: 'Hồ sơ',
    href: '/settings',
    icon: <UserCog size={18} />,
  },
  {
    page: 'products' as const,
    title: 'Hàng hóa',
    href: '/settings/products',
    icon: <Package size={18} />,
  },
  {
    page: 'purchase' as const,
    title: 'Mua hàng',
    href: '/settings/purchase',
    icon: <ShoppingCart size={18} />,
  },
  {
    page: 'customers' as const,
    title: 'Khách hàng',
    href: '/settings/customers',
    icon: <Contact size={18} />,
  },
  {
    page: 'payment' as const,
    title: 'Thanh toán',
    href: '/settings/payment',
    icon: <Landmark size={18} />,
    permission: 'system-setting:read' as const,
  },
  {
    page: 'ocr' as const,
    title: 'OCR',
    href: '/settings/ocr',
    icon: <ScanText size={18} />,
    permission: 'system-setting:read' as const,
  },
  {
    page: 'ai' as const,
    title: 'AI',
    href: '/settings/ai',
    icon: <Sparkles size={18} />,
    permission: 'system-setting:read' as const,
  },
  {
    page: 'dqg' as const,
    title: 'Liên thông CSDL Dược',
    href: '/settings/dqg',
    icon: <Link2 size={18} />,
    permission: 'system-setting:read' as const,
  },
  {
    page: 'support' as const,
    title: 'Hỗ trợ (QR, Link)',
    href: '/settings/support',
    icon: <Headset size={18} />,
    permission: 'system-setting:update' as const,
  },
  {
    page: 'account' as const,
    title: 'Tài khoản',
    href: '/settings/account',
    icon: <Wrench size={18} />,
  },
  {
    page: 'appearance' as const,
    title: 'Giao diện',
    href: '/settings/appearance',
    icon: <Palette size={18} />,
  },
]

export function Settings() {
  return (
    <>
      {/* ===== Top Heading ===== */}
      <Header>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fixed>
        <div className='space-y-0.5'>
          <h1 className='text-2xl font-bold tracking-tight md:text-3xl'>
            Cài đặt
          </h1>
          <p className='text-muted-foreground'>
            Quản lý cài đặt tài khoản, cửa hàng và giao diện.
          </p>
        </div>
        <Separator className='my-4 lg:my-6' />
        <div className='flex flex-1 flex-col space-y-2 overflow-hidden md:space-y-2 lg:flex-row lg:space-y-0 lg:space-x-8'>
          <aside data-tour='settings-nav' className='top-0 lg:sticky lg:min-w-52 lg:shrink-0'>
            <SidebarNav items={sidebarNavItems} />
          </aside>
          <div className='flex min-w-0 flex-1 overflow-y-hidden p-1'>
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  )
}
