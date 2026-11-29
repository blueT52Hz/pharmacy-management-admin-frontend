import { useEffect, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useStockCountsSearch } from './use-stock-counts-search'

/**
 * Ô "Theo mã phiếu kiểm" + nút mở tìm nâng cao (KiotViet): mã phiếu, mã/tên hàng, lô/HSD.
 * Ô chính tìm ngay khi gõ; khung nâng cao chỉ áp khi bấm "Tìm kiếm".
 */
export function StockCountsAdvancedSearch() {
  const { search, patch } = useStockCountsSearch()
  const be = isRealDomain('stock-count')

  // Ô chính: gõ → debounce 300ms → URL. URL đổi từ ngoài (Bỏ lọc, khung nâng cao) → đồng bộ lại.
  const [text, setText] = useState(search.code ?? '')
  const debounced = useDebouncedValue(text.trim(), 300)
  useEffect(() => {
    if (debounced !== (search.code ?? '')) patch({ code: debounced || undefined })
  }, [debounced]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setText((t) => (t.trim() === (search.code ?? '') ? t : (search.code ?? '')))
  }, [search.code])

  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ code: '', product: '', lot: '' })
  const openPanel = () => {
    setDraft({ code: search.code ?? '', product: search.product ?? '', lot: search.lot ?? '' })
    setOpen(true)
  }
  const apply = () => {
    patch({
      code: draft.code.trim() || undefined,
      product: be ? undefined : draft.product.trim() || undefined,
      lot: be ? undefined : draft.lot.trim() || undefined,
    })
    setOpen(false)
  }
  const advancedOn = !be && Boolean(search.product || search.lot)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div data-tour='stock-counts-search' className='border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex h-8 w-full items-center gap-2 rounded-md border bg-transparent ps-2.5 pe-1 text-sm shadow-xs focus-within:ring-[3px] sm:max-w-md'>
          <Search className='text-muted-foreground size-4 shrink-0' />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Theo mã phiếu kiểm'
            aria-label='Theo mã phiếu kiểm'
            className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none'
          />
          <button
            type='button'
            aria-label='Tìm kiếm nâng cao'
            title='Tìm kiếm nâng cao'
            onClick={() => (open ? setOpen(false) : openPanel())}
            className={cn('hover:bg-accent rounded p-1', (open || advancedOn) && 'bg-accent text-primary')}
          >
            <SlidersHorizontal className='size-4' />
          </button>
        </div>
      </PopoverAnchor>
      <PopoverContent align='start' className='w-(--radix-popover-trigger-width) min-w-80 space-y-3'>
        <form
          className='space-y-3'
          onSubmit={(e) => {
            e.preventDefault()
            apply()
          }}
        >
          <Input placeholder='Theo mã phiếu kiểm' value={draft.code} onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))} />
          {/* BE chỉ tìm theo mã phiếu: ô hàng/lô khoá, không gửi lên. */}
          <Input
            placeholder={be ? 'Theo mã, tên hàng (chưa hỗ trợ)' : 'Theo mã, tên hàng'}
            disabled={be}
            title={be ? 'Hệ thống chưa hỗ trợ' : undefined}
            value={be ? '' : draft.product}
            onChange={(e) => setDraft((d) => ({ ...d, product: e.target.value }))}
          />
          <Input
            placeholder={be ? 'Theo lô, hạn sử dụng (chưa hỗ trợ)' : 'Theo lô, hạn sử dụng'}
            disabled={be}
            title={be ? 'Hệ thống chưa hỗ trợ' : undefined}
            value={be ? '' : draft.lot}
            onChange={(e) => setDraft((d) => ({ ...d, lot: e.target.value }))}
          />
          <div className='flex justify-end border-t pt-3'>
            <Button type='submit' size='sm'>Tìm kiếm</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
