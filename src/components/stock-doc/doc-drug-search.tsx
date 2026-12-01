import { useEffect, useRef, useState } from 'react'
import { ImageIcon, LayoutGrid, Search } from 'lucide-react'
import { fetchBranchProductSearch, useBranchProductSearch, type BranchProductSearchScope } from '@/api/hooks/use-branch-product-search'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { cn } from '@/lib/utils'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { DocCategoryPickerDialog } from './doc-category-picker-dialog'

export type PickedDrug = { id: string; name: string }

/**
 * Ô "Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)" như KiotViet: gợi ý ảnh, tên, mã · SĐK/barcode, tồn chi nhánh;
 * Enter/bấm → thêm vào phiếu, xoá chữ, giữ focus để quét/gõ tiếp. ↑↓ chọn gợi ý.
 * Tìm ở BE (`GET /stock/branch-products/search`), phạm vi theo loại phiếu (`scope`); tồn lấy thẳng từ kết quả BE.
 */
export function DocDrugSearch({ branchId, scope, onPick, showCost = false, onPickGroups }: {
  branchId: string | null
  /** Phạm vi theo loại phiếu: `chain` (Nhập hàng), `branch-known` (Kiểm kho), `branch-in-stock` (Xuất huỷ/Xuất dùng/Trả NCC). */
  scope: BranchProductSearchScope
  onPick: (d: PickedDrug) => void
  /** Hiện "Giá" (giá nhập cuối theo chi nhánh) ở gợi ý — chỉ phiếu nhập hàng dùng. */
  showCost?: boolean
  /** Có truyền → hiện nút lưới "Chọn nhóm hàng" trong ô tìm; trả về id nhóm đã chọn (đã gồm nhóm con). */
  onPickGroups?: (categoryIds: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [groupsOpen, setGroupsOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const q = useDebouncedValue(text.trim(), 200)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const inFlightRef = useRef<string | null>(null)
  // Phạm vi theo chi nhánh mà chưa chọn chi nhánh (ADMIN xem Toàn chuỗi): không gọi API, nhắc chọn chi nhánh.
  const needBranch = scope !== 'chain' && !branchId
  const { data, isFetching, isPlaceholderData, isError, refetch } = useBranchProductSearch({ branchId, scope, q, enabled: q !== '' && !needBranch })
  const items = data?.hits ?? []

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
    // Kết quả của từ khoá trước (đang tải từ khoá mới) → không chọn nhầm.
    const d = isPlaceholderData ? undefined : items[i]
    if (!d) return
    onPick({ id: d.id, name: d.name })
    setText('')
    setActive(0)
  }

  /**
   * Máy quét barcode gõ xong là Enter ngay, trước khi debounce 200ms kịp chạy: tìm luôn với chữ hiện tại rồi chọn
   * hàng khớp chính xác mã/barcode, hoặc hàng duy nhất; nhiều kết quả mơ hồ thì để người dùng chọn.
   */
  const pickNow = async (raw: string) => {
    if (needBranch) return
    // Enter 2 lần nhanh cùng chữ khi chưa có kết quả: chỉ một lần chọn (khoá tới khi lần tra này xong).
    if (inFlightRef.current === raw) return
    inFlightRef.current = raw
    try {
      const { hits } = await fetchBranchProductSearch({ branchId, scope, q: raw, limit: 20 })
      if (inputRef.current?.value.trim() !== raw) return // người dùng đã gõ tiếp
      const lq = raw.toLowerCase()
      const d = hits.find((h) => h.code.toLowerCase() === lq || h.barcode.toLowerCase() === lq) ?? (hits.length === 1 ? hits[0] : undefined)
      if (!d) return
      onPick({ id: d.id, name: d.name })
      setText('')
      setActive(0)
    } catch {
      // Lỗi mạng: giữ chữ, người dùng thử lại; popover có nút "Thử lại" khi debounce chạy.
    } finally {
      inFlightRef.current = null
    }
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
            placeholder='Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)'
            aria-label='Tìm hàng hóa theo mã, tên, barcode, số đăng ký (F3)'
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
              if (e.key === 'Enter') {
                e.preventDefault()
                // Danh sách đã về cho đúng chữ này → chọn dòng đang sáng; đang tải (hoặc chưa có) → tra thẳng rồi chọn, không nuốt phím.
                if (q === text.trim() && data && !isPlaceholderData) pick(active)
                else if (text.trim()) void pickNow(text.trim())
              }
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
          {!needBranch && items.length === 0 && isError && !isFetching && (
            <li className='text-destructive flex items-center gap-2 px-3 py-2 text-sm'>
              Không tải được, thử lại
              <button type='button' className='underline' onMouseDown={(e) => { e.preventDefault(); void refetch() }}>Thử lại</button>
            </li>
          )}
          {needBranch && <li className='text-muted-foreground px-3 py-2 text-sm'>Chọn chi nhánh để tìm hàng</li>}
          {!needBranch && items.length === 0 && !isError && (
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
                {d.image ? <img src={d.image} alt='' className='size-full object-cover' /> : <ImageIcon className='text-muted-foreground size-5' />}
              </div>
              <div className='min-w-0 flex-1'>
                <p className='truncate text-sm font-medium'>{d.name}</p>
                <p className='text-muted-foreground text-xs'>
                  {[d.code, d.registrationNumber, d.barcode].filter(Boolean).join(' · ')}
                  {showCost && d.lastPurchaseCost != null && <> · Giá: {d.lastPurchaseCost.toLocaleString('vi-VN')}</>} · Tồn: {d.qtyOnHand.toLocaleString('vi-VN')}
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
