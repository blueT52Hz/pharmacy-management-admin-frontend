import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ImageIcon, Search } from 'lucide-react'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useStock } from '@/api/hooks/use-stock'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { addDrugToCart, displayPrice, matchExactCode, whyNotAddable } from '../lib/pos-add-drug'
import { posMoney } from '../lib/pos-format'
import { sellableQtyByDrug } from '../lib/sellable-stock'
import { useSelectedPriceBook } from '../lib/use-selected-price-book'

/** id cố định để phím F3 focus vào ô này. */
export const POS_PRODUCT_SEARCH_ID = 'pos-product-search'

/**
 * Ô "Tìm hàng hóa (F3)" trên thanh xanh: gõ tên/mã/hoạt chất (không cần dấu) hoặc
 * quét mã vạch. Enter thêm dòng đang chọn; mã quét khớp đúng thì thêm luôn (+1).
 */
export function PosProductSearchBox({ disabled }: { disabled?: boolean }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const book = useSelectedPriceBook()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const q = useDebouncedValue(text.trim(), 200)

  const { data: page } = useDrugs({ q, statuses: ['active'], page: 1, pageSize: 10 })
  const { data: stockRows } = useStock({ branchId })
  const sellable = useMemo(() => sellableQtyByDrug(stockRows ?? []), [stockRows])
  const { drugById } = useDrugCatalog()
  // Kết quả của lần gõ trước còn hiện trong lúc debounce — chỉ tin khi q đã khớp chữ đang gõ.
  const drugs = q && q === text.trim() ? (page?.items ?? []) : []

  const pick = (index: number) => {
    // Máy quét gõ xong là Enter ngay, chưa kịp hết debounce → so mã trên cả danh mục.
    const exact = matchExactCode([...drugById.values()], text)
    const target = exact ?? (drugs[index] ? { drug: drugs[index], unitId: undefined } : null)
    if (!target) return
    if (addDrugToCart(target.drug, sellable.get(target.drug.id) ?? 0, book, target.unitId)) {
      setText('')
      setActive(0)
    }
  }

  return (
    <div className='relative w-[480px] max-w-full'>
      <Search className='text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2' />
      <input
        id={POS_PRODUCT_SEARCH_ID}
        autoFocus
        autoComplete='off'
        disabled={disabled}
        value={text}
        placeholder='Tìm hàng hóa (F3)'
        className='bg-background text-foreground placeholder:text-muted-foreground h-[39px] w-full rounded-md ps-10 pe-3 text-sm outline-none'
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
            setActive((i) => Math.min(i + 1, drugs.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter') {
            e.preventDefault()
            pick(active)
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />

      {open && text.trim() && (
        <div className='bg-popover text-popover-foreground absolute start-0 top-full z-50 mt-2 max-h-[70vh] w-[34rem] overflow-y-auto rounded-md p-2 shadow-xl'>
          {drugs.length === 0 ? (
            <p className='text-muted-foreground p-3 text-sm'>
              {q === text.trim() ? 'Không tìm thấy hàng hóa phù hợp' : 'Đang tìm...'}
            </p>
          ) : (
            drugs.map((d, i) => {
              const stock = sellable.get(d.id) ?? 0
              const reason = whyNotAddable(d, stock, book)
              const price = displayPrice(d, book)
              return (
                <button
                  key={d.id}
                  type='button'
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    pick(i)
                  }}
                  className={cn(
                    'flex w-full items-start gap-4 rounded-md px-4 py-3 text-start text-sm',
                    i === active && 'bg-primary/10',
                    reason && 'opacity-60'
                  )}
                >
                  {d.images[0] ? (
                    <img src={d.images[0]} alt='' className='size-12 shrink-0 rounded object-cover' />
                  ) : (
                    <span className='bg-muted text-muted-foreground grid size-12 shrink-0 place-items-center rounded'>
                      <ImageIcon className='size-5' />
                    </span>
                  )}
                  <span className='min-w-0 flex-1 space-y-1'>
                    <span className='block font-semibold'>{d.name}</span>
                    <span className='block'>{d.code}</span>
                    <span className='block'>
                      Tồn: {stock}<span className='mx-2 opacity-50'>|</span>KH đặt: 0
                      {reason && <span className='text-destructive'> · {reason}</span>}
                    </span>
                  </span>
                  <span className='text-primary shrink-0 font-semibold'>
                    {price === null ? '—' : posMoney(price)}
                  </span>
                </button>
              )
            })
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
