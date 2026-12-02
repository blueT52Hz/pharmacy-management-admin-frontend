import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ImageIcon, Search } from 'lucide-react'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { useDrugs } from '@/api/hooks/use-drugs'
import { usePosProducts } from '@/api/hooks/use-pos-products'
import { isRealDomain } from '@/api/real-domains'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import {
  addBeRowToCart,
  addDrugToCart,
  displayPrice,
  matchExactCode,
  toBeSearchRow,
  whyNotAddable,
  type PosSearchRow,
} from '../lib/pos-add-drug'
import { posMoney } from '../lib/pos-format'
import { usePosBarcodeScan } from '../lib/use-pos-barcode-scan'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'

/** id cố định để phím F3 focus vào ô này. */
export const POS_PRODUCT_SEARCH_ID = 'pos-product-search'

/**
 * Ô "Tìm hàng hóa (F3)" (thanh xanh ở Bán nhanh, đầu cột phải ở Bán thường): gõ tên/mã/hoạt chất (không cần dấu) hoặc
 * quét mã vạch. Enter thêm dòng đang chọn; mã quét khớp đúng thì thêm luôn (+1).
 * Chế độ BE: gợi ý từ `/order/pos-products` (giá theo bảng + tồn bán được), mã vạch tra BE.
 */
export function PosProductSearchBox({ disabled, variant = 'bar' }: { disabled?: boolean; variant?: 'bar' | 'panel' }) {
  // `panel`: nằm trong cột phải nền trắng → cần viền, kéo hết chiều ngang, dropdown căn mép phải để không tràn màn.
  const panel = variant === 'panel'
  const beMode = isRealDomain('sales-order')
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const book = useSelectedPriceBook()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const q = useDebouncedValue(text.trim(), 200)
  // Kết quả của lần gõ trước còn hiện trong lúc debounce — chỉ tin khi q đã khớp chữ đang gõ.
  const settled = !!q && q === text.trim()

  const { drugById } = useDrugCatalog()
  const { data: page } = useDrugs({ q, statuses: ['active'], page: 1, pageSize: 10 })
  // F8: tồn đọc thẳng BE (tự làm mới 30 giây / khi quay lại tab), không dùng bản chụp lúc đăng nhập.
  const { data: live } = useLiveStockByDrug(branchId)
  const sellable = useMemo(() => live?.sellable ?? new Map<string, number>(), [live])
  const { data: posProducts } = usePosProducts({
    branchId,
    search: q,
    priceBookId: book?.id,
    enabled: beMode && !!q,
  })
  const onScanKeyDown = usePosBarcodeScan({ branchId, drugById, book, onScanned: () => setText('') })

  const rows: PosSearchRow[] = useMemo(() => {
    if (!settled) return []
    if (beMode) {
      // Join theo product.id; SP chưa có trong danh mục của máy thì bỏ (không đổi được đơn vị).
      return (posProducts ?? []).flatMap((p) => {
        const drug = drugById.get(p.id)
        return drug ? [toBeSearchRow(p, drug, book)] : []
      })
    }
    return (page?.items ?? []).map((d) => {
      const stock = sellable.get(d.id) ?? 0
      return { drug: d, stock, price: displayPrice(d, book), reason: whyNotAddable(d, stock, book) }
    })
  }, [settled, beMode, posProducts, page, drugById, sellable, book])

  const done = () => {
    setText('')
    setActive(0)
  }
  const pick = (index: number) => {
    const row = rows[index]
    if (beMode) {
      if (row && addBeRowToCart(row, book)) done()
      return
    }
    // Máy quét gõ xong là Enter ngay, chưa kịp hết debounce → so mã trên cả danh mục.
    const exact = matchExactCode([...drugById.values()], text)
    const target = exact ?? (row ? { drug: row.drug, unitId: undefined } : null)
    if (!target) return
    if (addDrugToCart(target.drug, sellable.get(target.drug.id) ?? 0, book, target.unitId)) done()
  }

  return (
    <div className={cn('relative min-w-0 max-w-full', panel ? 'flex-1' : 'w-[480px]')}>
      <Search className='text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2' />
      <input
        id={POS_PRODUCT_SEARCH_ID}
        autoFocus
        autoComplete='off'
        disabled={disabled}
        value={text}
        placeholder='Tìm hàng hóa (F3)'
        className={cn(
          'bg-background text-foreground placeholder:text-muted-foreground h-[39px] w-full rounded-md ps-10 pe-3 text-sm outline-none',
          panel && 'border-input focus-visible:border-primary border'
        )}
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        // Trễ một nhịp để onMouseDown của gợi ý kịp chạy trước khi danh sách đóng.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((i) => Math.min(i + 1, rows.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter') {
            // BE: chuỗi giống mã vạch → tra BE (handler tự preventDefault); còn lại thêm dòng đang chọn.
            if (beMode) void onScanKeyDown(e)
            if (e.defaultPrevented) return
            e.preventDefault()
            pick(active)
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />

      {open && text.trim() && (
        <div
          className={cn(
            'bg-popover text-popover-foreground absolute top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-md p-2 shadow-xl',
            panel ? 'end-0 w-[min(34rem,calc(100vw-3rem))] border' : 'start-0 w-[34rem]'
          )}
        >
          {rows.length === 0 ? (
            <p className='text-muted-foreground p-3 text-sm'>
              {settled ? 'Không tìm thấy hàng hóa phù hợp' : 'Đang tìm...'}
            </p>
          ) : (
            rows.map((r, i) => (
              <button
                key={r.drug.id}
                type='button'
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(i)
                }}
                className={cn(
                  'flex w-full items-start gap-4 rounded-md px-4 py-3 text-start text-sm',
                  i === active && 'bg-primary/10',
                  r.reason && 'opacity-60'
                )}
              >
                {r.drug.images[0] ? (
                  <img src={r.drug.images[0]} alt='' className='size-12 shrink-0 rounded object-cover' />
                ) : (
                  <span className='bg-muted text-muted-foreground grid size-12 shrink-0 place-items-center rounded'>
                    <ImageIcon className='size-5' />
                  </span>
                )}
                <span className='min-w-0 flex-1 space-y-1'>
                  <span className='block font-semibold'>{r.drug.name}</span>
                  <span className='block'>{r.drug.code}</span>
                  <span className='block'>
                    Tồn: {r.stock}<span className='mx-2 opacity-50'>|</span>KH đặt: 0
                    {r.reason && <span className='text-destructive'> · {r.reason}</span>}
                  </span>
                </span>
                <span className='text-primary shrink-0 font-semibold'>
                  {r.price === null ? '—' : posMoney(r.price)}
                </span>
              </button>
            ))
          )}
          <Link to='/products' className='block py-3 text-center text-sm hover:underline'
            onMouseDown={(e) => e.preventDefault()}>
            + Thêm mới hàng hóa
          </Link>
        </div>
      )}
    </div>
  )
}
