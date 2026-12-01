import { useEffect, useMemo, useRef, useState } from 'react'
import { ImageIcon, LayoutGrid, Search } from 'lucide-react'
import { useLiveStockByDrug } from '@/api/hooks/use-live-stock'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { DocCategoryPickerDialog } from './doc-category-picker-dialog'

/**
 * Số hàng tải khi cần lọc theo tập lô (lọc xong cắt về 20 gợi ý). `/drugs` không lọc theo id nên phải tải rộng:
 * từ khoá phổ biến khớp hàng trăm hàng, hàng có lô ở chi nhánh có thể nằm sau — dùng cùng trần với danh sách chọn.
 */
export const RESTRICTED_FETCH = 1000

export type PickedDrug = { id: string; name: string }

/**
 * Ô "Tìm hàng hóa theo mã hoặc tên (F3)" như KiotViet: gợi ý ảnh, tên, mã, tồn chi nhánh;
 * Enter/bấm → thêm vào phiếu, xoá chữ, giữ focus để quét/gõ tiếp. ↑↓ chọn gợi ý.
 */
export function DocDrugSearch({ branchId, onPick, showCost = false, onPickGroups, restrictToIds }: {
  branchId: string | null
  onPick: (d: PickedDrug) => void
  /** Hiện "Giá" (giá nhập cuối theo chi nhánh) ở gợi ý — chỉ phiếu nhập hàng dùng. */
  showCost?: boolean
  /** Có truyền → hiện nút lưới "Chọn nhóm hàng" trong ô tìm; trả về id nhóm đã chọn (đã gồm nhóm con). */
  onPickGroups?: (categoryIds: string[]) => void
  /** Có truyền → gợi ý chỉ gồm hàng có id trong tập (Kiểm kho: hàng có ≥1 lô ở chi nhánh). Không truyền = như cũ. */
  restrictToIds?: ReadonlySet<string>
}) {
  const [open, setOpen] = useState(false)
  const [groupsOpen, setGroupsOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const q = useDebouncedValue(text.trim(), 200)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { data, isFetching } = useDrugs({
    q, statuses: ['active'], page: 1, pageSize: restrictToIds ? RESTRICTED_FETCH : 20,
    ...(showCost ? { branchId: branchId ?? undefined } : {}),
  })
  // Lọc theo tập sau khi tải: tải rộng hơn để vẫn đủ gợi ý, rồi cắt về 20.
  const items = restrictToIds ? restrictDrugsToIds(data?.items ?? [], restrictToIds).slice(0, 20) : data?.items ?? []
  // F8: tồn đọc thẳng BE khi `stock` thật (không dùng bản chụp lúc đăng nhập).
  const { data: live } = useLiveStockByDrug(branchId)
  const onHand = useMemo(() => live?.onHand ?? new Map<string, number>(), [live])

  // F3 = vào ô tìm (chặn tìm-trong-trang của trình duyệt).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F3') return
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pick = (i: number) => {
    const d = items[i]
    if (!d) return
    onPick({ id: d.id, name: d.name })
    setText('')
    setActive(0)
  }

  return (
    <Popover open={open && q !== ''} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div
          ref={wrapRef}
          className='border-input dark:bg-input/30 focus-within:border-ring focus-within:ring-ring/50 flex h-9 w-full max-w-lg items-center gap-2 rounded-md border bg-transparent px-2.5 text-sm shadow-xs focus-within:ring-[3px]'
        >
          <Search className='text-muted-foreground size-4 shrink-0' />
          <input
            ref={inputRef}
            value={text}
            placeholder='Tìm hàng hóa theo mã hoặc tên (F3)'
            aria-label='Tìm hàng hóa theo mã hoặc tên'
            className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none'
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value)
              setActive(0)
              setOpen(true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false)
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
              // Enter ngay khi vừa gõ xong (debounce chưa kịp) vẫn chọn đúng nếu danh sách đã về.
              if (e.key === 'Enter' && q === text.trim()) { e.preventDefault(); pick(active) }
            }}
          />
          {onPickGroups && (
            <button
              type='button'
              title='Chọn nhóm hàng'
              aria-label='Chọn nhóm hàng'
              className='text-muted-foreground hover:text-foreground shrink-0 rounded p-0.5'
              onClick={() => setGroupsOpen(true)}
            >
              <LayoutGrid className='size-4' />
            </button>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align='start'
        className='w-(--radix-popover-trigger-width) min-w-80 p-0'
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => { if (wrapRef.current?.contains(e.target as Node)) e.preventDefault() }}
      >
        <ul className='max-h-96 overflow-y-auto py-1'>
          {items.length === 0 && (
            <li className='text-muted-foreground px-3 py-2 text-sm'>{isFetching ? 'Đang tìm...' : 'Không tìm thấy hàng hóa'}</li>
          )}
          {items.map((d, i) => (
            <li
              key={d.id}
              role='option'
              aria-selected={i === active}
              className={cn('flex cursor-pointer items-center gap-3 px-3 py-2', i === active && 'bg-accent')}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(i) }}
            >
              <div className='bg-muted flex size-10 shrink-0 items-center justify-center overflow-hidden rounded'>
                {d.images?.[0] ? <img src={d.images[0]} alt='' className='size-full object-cover' /> : <ImageIcon className='text-muted-foreground size-5' />}
              </div>
              <div className='min-w-0 flex-1'>
                <p className='truncate text-sm font-medium'>{d.name}</p>
                <p className='text-muted-foreground text-xs'>
                  {d.code}{showCost && <> · Giá: {d.lastPurchaseCost.toLocaleString('vi-VN')}</>} · Tồn: {(onHand.get(d.id) ?? 0).toLocaleString('vi-VN')}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </PopoverContent>
      {onPickGroups && (
        <DocCategoryPickerDialog open={groupsOpen} onClose={() => setGroupsOpen(false)} onDone={onPickGroups} />
      )}
    </Popover>
  )
}

/** `ids` undefined = không giới hạn; có = chỉ giữ hàng nằm trong tập. */
function restrictDrugsToIds<T extends { id: string }>(drugs: T[], ids: ReadonlySet<string> | undefined): T[] {
  return ids ? drugs.filter((d) => ids.has(d.id)) : drugs
}
