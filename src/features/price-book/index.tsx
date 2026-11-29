import { useState } from 'react'
import { toast } from 'sonner'
import type { PriceBook } from '@/api/contract'
import { useApplyPriceBookFormula } from '@/api/hooks/use-price-books'
import { useBranchStore } from '@/stores/branch-store'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ApplyFormulaConfirmDialog } from './components/apply-formula-confirm-dialog'
import { PriceBookDialog } from './components/price-book-dialog'
import { PriceBookFilterPanel } from './components/price-book-filter-panel'
import { PriceBookTable } from './components/price-book-table'
import { priceRowsParams, selectedBookIds, usePriceBookSearch } from './components/use-price-book-search'

/** Dialog bảng giá: null = đóng, 'new' = tạo, id = sửa. */
type DialogState = null | 'new' | string

export function PriceBookPage() {
  const [dialog, setDialog] = useState<DialogState>(null)
  const { search, patch } = usePriceBookSearch()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const apply = useApplyPriceBookFormula()
  const [askApply, setAskApply] = useState<PriceBook | null>(null)

  const handleCreated = (book: PriceBook) => {
    setDialog(null)
    // Tự chọn bảng mới để cột của nó hiện ngay.
    patch({ bookIds: [...selectedBookIds(search), book.id] })
    if (book.formula) setAskApply(book)
  }

  const runApply = async () => {
    if (!askApply) return
    try {
      const { count } = await apply.mutateAsync({ bookId: askApply.id, params: priceRowsParams(search, branchId) })
      toast.success(`Đã thêm ${count} dòng vào "${askApply.name}"`)
    } catch {
      toast.error('Áp công thức thất bại')
    } finally {
      setAskApply(null)
    }
  }

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      {/* fixed: trang không cuộn — chỉ bảng và cột lọc cuộn bên trong (giống /products). */}
      <Main fixed className='gap-3 px-3 py-3 @3xl/content:px-4 @5xl/content:px-4'>
        <div data-tour='price-book-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Thiết lập giá</h2>
          <p className='text-muted-foreground'>
            Bảng giá chung và các bảng giá riêng theo chi nhánh, người bán, thời gian
          </p>
        </div>
        <div className='flex min-h-0 flex-1 gap-4'>
          <PriceBookFilterPanel onCreateBook={() => setDialog('new')} onEditBook={setDialog} />
          <PriceBookTable onCreateBook={() => setDialog('new')} />
        </div>
      </Main>
      {dialog !== null && (
        <PriceBookDialog key={dialog} state={dialog} onClose={() => setDialog(null)} onCreated={handleCreated} />
      )}
      <ApplyFormulaConfirmDialog
        open={askApply !== null}
        onOpenChange={(o) => !o && setAskApply(null)}
        title='Thêm hàng theo công thức?'
        description={`Thêm tất cả hàng đang lọc vào "${askApply?.name ?? ''}" theo công thức của bảng?`}
        busy={apply.isPending}
        confirmLabel='Thêm'
        cancelLabel='Để sau'
        onConfirm={runApply}
      />
    </>
  )
}
