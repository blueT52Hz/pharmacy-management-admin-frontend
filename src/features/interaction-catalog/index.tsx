import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { MessageSquareWarning } from 'lucide-react'
import { CATALOG_TABS, type CatalogTab } from '@/api/hooks/use-interaction-catalog'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CatalogTable } from './components/catalog-table'

/**
 * Danh mục tương tác thuốc (quản trị): xem hoạt chất và 3 loại tương tác của dữ liệu DDInter, thêm ghi chú cho từng
 * dòng. Mọi vai đều xem được; chỉ vai có `interaction-note:update` (quản trị viên, quản lý chi nhánh) sửa ghi chú.
 */
export function InteractionCatalog() {
  const canEdit = useCan('interaction-note:update')
  const [tab, setTab] = useState<CatalogTab>('drugs')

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
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Danh mục tương tác thuốc</h2>
            <p className='text-muted-foreground'>
              Dữ liệu tương tác DDInter (chỉ đọc). Cột ghi chú dùng chung cho cả chuỗi
              {canEdit ? '' : '; bạn chỉ được xem.'}
            </p>
          </div>
          <Button variant='outline' asChild>
            <Link to='/interaction-catalog/feedback'>
              <MessageSquareWarning className='size-4' />
              Góp ý / Báo lỗi
            </Link>
          </Button>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as CatalogTab)} className='flex-1'>
          <TabsList className='h-auto flex-wrap'>
            {CATALOG_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
            ))}
          </TabsList>
          {/* Chỉ dựng tab đang mở: tab khác không gọi API và không giữ hàng nghìn dòng trong DOM. */}
          <div className='mt-4'>
            <CatalogTable key={tab} tab={tab} canEdit={canEdit} />
          </div>
        </Tabs>
      </Main>
    </>
  )
}
