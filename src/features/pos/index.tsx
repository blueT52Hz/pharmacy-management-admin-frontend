import { useState } from 'react'
import type { SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { CartPanel } from './components/cart-panel'
import { DrugSearchPanel } from './components/drug-search-panel'
import { ReceiptPrint } from './components/receipt-print'

export function Pos() {
  const canSell = useCan('order:create')
  // Hoá đơn vừa bán xong, mở ra để in. Giỏ đã được xoá nên cần giữ riêng ở đây.
  const [printed, setPrinted] = useState<SalesOrderDetail | null>(null)
  const [printOpen, setPrintOpen] = useState(false)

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
          <h2 className='text-2xl font-bold tracking-tight'>Bán hàng</h2>
          <p className='text-muted-foreground'>
            {isRealDomain('sales-order')
              ? 'Tra hàng theo tồn bán được của chi nhánh (Enter trong ô tìm = quét mã vạch) — lô xuất dự kiến (FEFO) hiện dưới từng dòng trong giỏ'
              : 'Hệ thống tự chọn lô theo hạn dùng gần nhất (FEFO) — lô sẽ xuất hiện dưới từng dòng trong giỏ'}
          </p>
        </div>

        {!canSell && (
          <Alert variant='destructive'>
            <AlertTitle>Không có quyền bán hàng</AlertTitle>
            <AlertDescription>
              Chỉ dược sĩ, quản lý và chủ nhà thuốc được lập hoá đơn bán. Bạn chỉ
              xem được tồn bán được.
            </AlertDescription>
          </Alert>
        )}

        {/* Màn hình nhỏ xếp dọc, ô tìm thuốc ở trên. */}
        <div className='grid gap-6 lg:grid-cols-5'>
          <div className='lg:col-span-2'>
            <DrugSearchPanel />
          </div>
          <div className='lg:col-span-3'>
            <CartPanel
              onCompleted={(order) => {
                setPrinted(order)
                setPrintOpen(true)
              }}
            />
          </div>
        </div>
      </Main>

      <ReceiptPrint order={printed} open={printOpen} onOpenChange={setPrintOpen} />
    </>
  )
}
