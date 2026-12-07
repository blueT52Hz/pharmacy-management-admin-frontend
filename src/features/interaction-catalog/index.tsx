import { Fragment, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { MessageSquareWarning } from 'lucide-react'
import { CATALOG_TABS, type CatalogTab } from '@/api/hooks/use-interaction-catalog'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { FIXED_PAGE_MAIN_CLASS } from '@/components/data-table'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CatalogTable } from './components/catalog-table'
import { DrugPairsTab } from './components/drug-pairs-tab'
import { OrphanNotesTable } from './components/orphan-notes-table'

/** Ngoài các tab danh mục: tra thuốc - thuốc và ghi chú mất liên kết. */
type PageTab = CatalogTab | 'drug-pairs' | 'orphans'

// Tab dạng pill: có viền + khoảng cách; tab đang chọn nền primary, tab thường hover đổi nền.
const PILL =
  'h-8 flex-none rounded-full border border-border bg-background px-3.5 text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm dark:data-[state=active]:border-primary dark:data-[state=active]:bg-primary dark:data-[state=active]:text-primary-foreground'

/**
 * Danh mục tương tác thuốc (quản trị): xem hoạt chất, 3 loại tương tác của dữ liệu DDInter và ánh xạ thuốc → hoạt chất,
 * thêm ghi chú cho từng dòng. Mọi vai đều xem được; chỉ vai có `interaction-note:update` (quản trị viên, quản lý chi nhánh) sửa ghi chú.
 */
export function InteractionCatalog() {
  const canEdit = useCan('interaction-note:update')
  const [tab, setTab] = useState<PageTab>(CATALOG_TABS[0].value)

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fixed className={FIXED_PAGE_MAIN_CLASS}>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>Danh mục tương tác thuốc</h2>
            <p className='text-muted-foreground'>
              Dữ liệu tương tác DDInter2.0
            </p>
          </div>
          <Button variant='outline' asChild>
            <Link to='/interaction-catalog/feedback'>
              <MessageSquareWarning className='size-4' />
              Góp ý / Báo lỗi
            </Link>
          </Button>
        </div>

        <Tabs value={tab} onValueChange={(v) => setTab(v as PageTab)} className='min-h-0 flex-1 max-md:flex-none'>
          <TabsList className='h-auto w-full flex-wrap justify-start gap-2 rounded-none bg-transparent p-0'>
            {CATALOG_TABS.map((t) => (
              <Fragment key={t.value}>
                <TabsTrigger value={t.value} className={PILL}>{t.label}</TabsTrigger>
                {t.value === 'mappings' && <TabsTrigger value='drug-pairs' className={PILL}>Thuốc - Thuốc</TabsTrigger>}
              </Fragment>
            ))}
            {/* Chỉ người sửa được ghi chú mới cần xem/xoá ghi chú mất liên kết. */}
            {canEdit && (
              <>
                <span aria-hidden className='mx-1 hidden h-6 w-px bg-border lg:block' />
                <TabsTrigger value='orphans' className={PILL}>Ghi chú mất liên kết</TabsTrigger>
              </>
            )}
          </TabsList>
          {/* Chỉ dựng tab đang mở: tab khác không gọi API và không giữ hàng nghìn dòng trong DOM. */}
          <div className='mt-2 flex min-h-0 flex-1 flex-col max-md:flex-none'>
            {tab === 'orphans' ? (
              <OrphanNotesTable />
            ) : tab === 'drug-pairs' ? (
              <DrugPairsTab />
            ) : (
              <CatalogTable key={tab} tab={tab} canEdit={canEdit} />
            )}
          </div>
        </Tabs>
      </Main>
    </>
  )
}
