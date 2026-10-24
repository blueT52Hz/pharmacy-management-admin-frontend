import { useState } from 'react'
import { Pencil, Search } from 'lucide-react'
import type { PriceBook } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { FilterTagsTrigger } from '@/features/drugs/components/products-filter-multi-select'
import { GENERAL_BOOK_ID } from './use-price-book-search'

type Props = {
  books: PriceBook[]
  /** Bảng đang hiện cột (gồm GENERAL_BOOK_ID nếu hiện Bảng giá chung). */
  value: string[]
  onChange: (ids: string[]) => void
  canEdit: boolean
  onCreate: () => void
  onEdit: (id: string) => void
}

/**
 * Chọn bảng giá như KiotViet: ô tag (bỏ nhanh bằng ×) + popover bên phải có tìm kiếm,
 * danh sách checkbox (bút chì sửa từng bảng, bảng "Chưa áp dụng" chữ đỏ),
 * "Chọn tất cả / Bỏ chọn tất cả" và nút "Áp dụng" — chỉ ghi lựa chọn khi bấm Áp dụng.
 */
export function PriceBookSelector({ books, value, onChange, canEdit, onCreate, onEdit }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string[]>(value)
  const [q, setQ] = useState('')
  const options = [
    { value: GENERAL_BOOK_ID, label: 'Bảng giá chung', inactive: false, editable: false },
    ...books.map((b) => ({ value: b.id, label: b.name, inactive: b.status !== 'active', editable: b.editable !== false })),
  ]
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()))
  const allChecked = options.every((o) => draft.includes(o.value))

  const openChange = (next: boolean) => {
    // Mở lại thì nháp bắt đầu từ lựa chọn đang áp dụng; đóng mà không bấm Áp dụng = bỏ nháp.
    if (next) {
      setDraft(value)
      setQ('')
    }
    setOpen(next)
  }
  const toggle = (id: string) => setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]))
  const apply = () => {
    onChange(options.map((o) => o.value).filter((id) => draft.includes(id)))
    setOpen(false)
  }

  return (
    <FilterTagsTrigger
      options={options}
      value={value}
      // Bấm × trên tag: áp dụng ngay; bỏ hết thì quay về Bảng giá chung (luôn phải có ít nhất 1 cột giá).
      onChange={(next) => onChange(next?.length ? next : [GENERAL_BOOK_ID])}
      placeholder='Chọn bảng giá'
      open={open}
      onOpenChange={openChange}
      contentClassName='flex max-h-[min(600px,80svh)] w-[22rem] flex-col'
    >
      <div className='flex items-center justify-between px-4 pt-3'>
        <h4 className='text-sm font-semibold'>Bảng giá</h4>
        {canEdit && (
          <Button variant='link' size='sm' className='h-auto p-0' onClick={() => { setOpen(false); onCreate() }}>
            Tạo mới
          </Button>
        )}
      </div>
      <div className='relative px-4 py-3'>
        <Search className='text-muted-foreground absolute top-1/2 left-6.5 size-4 -translate-y-1/2' />
        <Input autoFocus placeholder='Tìm kiếm' value={q} onChange={(e) => setQ(e.target.value)} className='h-9 ps-8' />
      </div>
      <ul className='min-h-40 flex-1 overflow-y-auto pb-2'>
        {shown.length === 0 && <li className='text-muted-foreground px-4 py-2 text-sm'>Không tìm thấy bảng giá</li>}
        {shown.map((o) => (
          <li key={o.value} className='group hover:bg-accent flex items-center gap-2 px-4 py-1.5'>
            <label className='flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm'>
              <Checkbox checked={draft.includes(o.value)} onCheckedChange={() => toggle(o.value)} />
              <span className={cn('truncate', o.inactive && 'text-destructive')} title={o.inactive ? 'Chưa áp dụng' : undefined}>
                {o.label}
              </span>
            </label>
            {canEdit && o.editable && (
              <Button
                variant='ghost'
                size='icon'
                className='size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                aria-label={`Sửa ${o.label}`}
                title='Sửa thông tin bảng giá'
                onClick={() => { setOpen(false); onEdit(o.value) }}
              >
                <Pencil className='size-3.5' />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className='flex items-center justify-between border-t px-4 py-3'>
        <Button
          variant='link'
          size='sm'
          className='h-auto p-0'
          onClick={() => setDraft(allChecked ? [] : options.map((o) => o.value))}
        >
          {allChecked ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
        </Button>
        <Button size='sm' disabled={draft.length === 0} onClick={apply}>Áp dụng</Button>
      </div>
    </FilterTagsTrigger>
  )
}
