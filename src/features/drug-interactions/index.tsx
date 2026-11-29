import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { InteractionLookup } from './components/interaction-lookup'

/** Tra cứu độc lập, không cần giỏ hàng. Mọi vai xem được (không phải thao tác bán). */
export function DrugInteractions() {
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='drug-interactions-header'>
          <h2 className='text-2xl font-bold tracking-tight'>
            Phân tích thuốc
          </h2>
          <p className='text-muted-foreground max-w-prose text-sm'>
            Đối chiếu một hoặc nhiều thuốc với mô tả bệnh nhân: tương tác, trùng
            hoạt chất, chống chỉ định, dị ứng. Kết quả chỉ để tham khảo, dược sĩ
            chịu trách nhiệm quyết định cuối cùng.
          </p>
        </div>
        <InteractionLookup />
      </Main>
    </>
  )
}
