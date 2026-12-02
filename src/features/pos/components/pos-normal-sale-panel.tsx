import { useState } from 'react'
import { ChevronLeft, ChevronRight, Filter, Maximize2, Minimize2, Image as ImageOn, ImageOff, LayoutGrid, List } from 'lucide-react'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useDrugs } from '@/api/hooks/use-drugs'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { posMoney } from '../lib/pos-format'
import { POS_THEME } from '../lib/pos-theme'
import type { useCheckout } from '../lib/use-checkout'
import type { PosSale } from '../lib/use-pos-sale'
import { PosPaymentPanel } from './pos-payment-panel'
import { PosProductGrid } from './pos-product-grid'
import { PosSearchWithAi } from './pos-search-with-ai'

const PAGE_SIZE = 18
const WIDE_KEY = 'pos-payment-wide'

/** Nhớ lựa chọn mở rộng khung thanh toán; localStorage lỗi/bị chặn thì coi như thu nhỏ. */
// eslint-disable-next-line react-refresh/only-export-components
export function useWidePayment() {
  const [wide, setWide] = useState(() => {
    try {
      return localStorage.getItem(WIDE_KEY) === '1'
    } catch {
      return false
    }
  })
  const toggle = () => {
    const next = !wide
    setWide(next)
    try {
      localStorage.setItem(WIDE_KEY, next ? '1' : '0')
    } catch { /* bỏ qua: không lưu được vẫn dùng được */ }
  }
  return [wide, toggle] as const
}

type Props = {
  sale: PosSale
  checkout: ReturnType<typeof useCheckout>
  payOpen: boolean
  onPayOpenChange: (open: boolean) => void
  onPay: () => void
  onOpenNlu: () => void
  onOpenAssistant: () => void
}

/**
 * Cột phải Bán thường: ô tìm hàng (F3) + 2 nút AI, 3 nút (dạng danh sách/lưới, lọc nhóm,
 * ẩn/hiện ảnh), lưới hàng, phân trang + THANH TOÁN. THANH TOÁN mở ngăn kéo bên phải.
 * Ô tìm khách (F4) nằm đầu cột giỏ hàng bên trái (`CartPanel`).
 */
export function PosNormalSalePanel({ sale, checkout, payOpen, onPayOpenChange, onPay, onOpenNlu, onOpenAssistant }: Props) {
  const [page, setPage] = useState(1)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [showImages, setShowImages] = useState(true)
  const [wide, toggleWide] = useWidePayment()
  const { data: categories = [] } = useDrugCategories()
  const { data, isLoading } = useDrugs({
    statuses: ['active'],
    categoryIds: categoryId ? [categoryId] : undefined,
    page,
    pageSize: PAGE_SIZE,
  })
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  const iconBtn = 'size-9 text-foreground'

  return (
    <div className='flex h-full min-h-0 flex-col gap-4 max-md:gap-2'>
      <PosSearchWithAi variant='panel' disabled={!sale.canSell} onOpenNlu={onOpenNlu} onOpenAssistant={onOpenAssistant} />
      <div className='flex items-center justify-end gap-2'>
        {/* Điện thoại: tab này không thấy giỏ, nên nhắc nhanh số mặt hàng và tổng tiền ở hàng công cụ. */}
        <span className='text-muted-foreground me-auto text-sm md:hidden'>
          {sale.lines.length > 0 ? <>Hoá đơn: <b className='text-foreground tabular-nums'>{sale.lines.length}</b> hàng</> : 'Chạm hàng để thêm'}
        </span>
        <Button variant='ghost' size='icon' className={iconBtn} title={view === 'grid' ? 'Dạng danh sách' : 'Dạng lưới'}
          onClick={() => setView((v) => (v === 'grid' ? 'list' : 'grid'))}>
          {view === 'grid' ? <List className='size-5' /> : <LayoutGrid className='size-5' />}
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant='ghost' size='icon' className={cn(iconBtn, categoryId && 'text-primary')} title='Lọc theo nhóm hàng'>
              <Filter className='size-5' />
            </Button>
          </PopoverTrigger>
          <PopoverContent align='end' className='max-h-96 w-64 overflow-y-auto p-2'>
            <p className='px-2 pb-2 text-sm font-semibold'>Nhóm hàng</p>
            {[{ id: null, name: 'Tất cả' }, ...categories].map((c) => (
              <button key={c.id ?? 'all'} type='button'
                onClick={() => { setCategoryId(c.id); setPage(1) }}
                className={cn('hover:bg-accent block w-full rounded px-2 py-1.5 text-start text-sm', c.id === categoryId && 'text-primary font-semibold')}>
                {c.name}
              </button>
            ))}
          </PopoverContent>
        </Popover>
        <Button variant='ghost' size='icon' className={iconBtn} title={showImages ? 'Ẩn ảnh' : 'Hiện ảnh'}
          onClick={() => setShowImages((s) => !s)}>
          {showImages ? <ImageOn className='size-5' /> : <ImageOff className='size-5' />}
        </Button>
      </div>

      <div data-tour='pos-product-grid' className='min-h-0 flex-1 overflow-y-auto pt-4 max-md:-me-3 max-md:pe-3 max-md:pt-0'>
        <PosProductGrid items={data?.items ?? []} isLoading={isLoading} view={view} showImages={showImages} disabled={!sale.canSell} />
      </div>

      <div className='flex items-center gap-4 max-md:gap-2'>
        <div className='flex items-center gap-3 text-sm max-md:gap-1.5'>
          <Button variant='outline' size='icon' className='size-7 rounded-full' disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)} aria-label='Trang trước'>
            <ChevronLeft className='size-4' />
          </Button>
          {page}/{pageCount}
          <Button variant='outline' size='icon' className='size-7 rounded-full' disabled={page >= pageCount}
            onClick={() => setPage((p) => p + 1)} aria-label='Trang sau'>
            <ChevronRight className='size-4' />
          </Button>
        </div>
        <Button size='lg' data-tour='pos-pay-button' className='h-[61px] flex-1 rounded-xl text-lg font-medium uppercase max-md:h-12 max-md:text-base' disabled={!sale.canSell}
          onClick={() => onPayOpenChange(true)}>
          Thanh toán
          {/* Điện thoại: ghi luôn số tiền cần thu ngay trên nút. */}
          {sale.lines.length > 0 && <span className='tabular-nums md:hidden'> · {posMoney(sale.subtotal)}</span>}
        </Button>
      </div>

      <Sheet open={payOpen} onOpenChange={(o) => !checkout.busy && onPayOpenChange(o)}>
        <SheetContent
          className={cn('w-full gap-0 p-6 pt-4 sm:max-w-lg', wide && 'md:w-1/2 md:min-w-lg md:max-w-none')}
          style={POS_THEME}
        >
          <SheetTitle className='sr-only'>Thanh toán</SheetTitle>
          <SheetDescription className='sr-only'>Thông tin thanh toán hoá đơn đang mở</SheetDescription>
          {/* Chỉ từ md: điện thoại giữ full width. Nằm cạnh nút đóng (X) của Sheet. */}
          <Button variant='ghost' size='icon' className='absolute end-10 top-2.5 hidden size-7 md:inline-flex'
            title={wide ? 'Thu nhỏ' : 'Mở rộng'} aria-label={wide ? 'Thu nhỏ' : 'Mở rộng'} onClick={toggleWide}>
            {wide ? <Minimize2 className='size-4' /> : <Maximize2 className='size-4' />}
          </Button>
          <PosPaymentPanel sale={sale} checkout={checkout} onPay={onPay} variant='drawer' className='pe-8 md:[&>div:first-child]:pe-8' />
        </SheetContent>
      </Sheet>
    </div>
  )
}
