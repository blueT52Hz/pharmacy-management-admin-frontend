import { useEffect, useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useSuppliersSearch } from './use-suppliers-search'

const CODE_LABEL = 'Theo mã, tên, số điện thoại'
const NOTE_LABEL = 'Theo ghi chú'

/**
 * Ô tìm NCC như KiotViet:
 * - Gõ rồi Enter mới tìm (không tìm theo từng phím).
 * - ✕ xoá cả ô chính lẫn tìm nâng cao.
 * - Nút ⚙ mở tìm nâng cao: "Theo mã, tên, số điện thoại" + "Theo ghi chú" → Tìm kiếm.
 *   Khi có tìm theo ghi chú, ô chính hiện tóm tắt "Theo …: …; Theo ghi chú: …" (chỉ đọc, bấm để sửa).
 */
export function SuppliersSearchBox() {
  const { search, patch } = useSuppliersSearch()
  const [text, setText] = useState(search.q ?? '')
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  // URL đổi từ ngoài (back/forward, xoá) → ô chính hiện đúng giá trị.
  useEffect(() => setText(search.q ?? ''), [search.q])

  // Chế độ BE: BE không tìm theo ghi chú → bỏ qua `note` trên URL, ô ghi chú khoá.
  const noteLocked = isRealDomain('supplier')
  const hasNote = !!search.note && !noteLocked
  const summary = [search.q && `${CODE_LABEL}: ${search.q}`, hasNote && `${NOTE_LABEL}: ${search.note}`]
    .filter(Boolean)
    .join('; ')

  const openAdvanced = (o: boolean) => {
    // Mở lại → nạp điều kiện đang áp dụng; ô chính đang gõ dở thì lấy chữ đang gõ.
    if (o) {
      setCode(hasNote ? (search.q ?? '') : text)
      setNote(search.note ?? '')
    }
    setOpen(o)
  }
  const submitAdvanced = () => {
    patch({ q: code.trim() || undefined, note: noteLocked ? undefined : note.trim() || undefined })
    setOpen(false)
  }
  const clear = () => {
    setText('')
    patch({ q: undefined, note: undefined })
  }

  return (
    <Popover open={open} onOpenChange={openAdvanced}>
      <PopoverAnchor asChild>
        <div className='relative w-full max-w-md'>
          <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
          <Input
            className='h-8 ps-8 pe-16'
            placeholder={CODE_LABEL}
            aria-label='Tìm nhà cung cấp theo mã, tên, số điện thoại'
            enterKeyHint='search'
            value={hasNote ? summary : text}
            readOnly={hasNote}
            onClick={() => hasNote && openAdvanced(true)}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !hasNote) patch({ q: text.trim() || undefined })
            }}
          />
          <div className='absolute top-1/2 right-1 flex -translate-y-1/2 items-center'>
            {(text || hasNote) && (
              <Button variant='ghost' size='icon' className='size-6' aria-label='Xoá tìm kiếm' onClick={clear}>
                <X className='size-3.5' />
              </Button>
            )}
            <PopoverTrigger asChild>
              <Button variant='ghost' size='icon' className='size-6' aria-label='Tìm kiếm nâng cao'>
                <SlidersHorizontal className='size-3.5' />
              </Button>
            </PopoverTrigger>
          </div>
        </div>
      </PopoverAnchor>
      <PopoverContent align='start' className='w-80 p-3'>
        <form
          className='space-y-3'
          onSubmit={(e) => {
            e.preventDefault()
            submitAdvanced()
          }}
        >
          <Input autoFocus className='h-8' placeholder={CODE_LABEL} aria-label={CODE_LABEL} value={code} onChange={(e) => setCode(e.target.value)} />
          <Input className='h-8' placeholder={NOTE_LABEL} aria-label={NOTE_LABEL} value={noteLocked ? '' : note}
            disabled={noteLocked} onChange={(e) => setNote(e.target.value)} />
          {noteLocked && <BeMissingNote />}
          <div className='flex justify-end'>
            <Button type='submit' size='sm'>Tìm kiếm</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
