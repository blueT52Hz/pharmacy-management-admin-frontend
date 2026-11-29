import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCustomersSearch } from './use-customers-search'

/** Ô tìm KH như KiotViet: "Theo mã, tên, số điện thoại" — gõ rồi Enter mới tìm; ✕ xoá. */
export function CustomersSearchBox() {
  const { search, patch } = useCustomersSearch()
  const [text, setText] = useState(search.q ?? '')
  // URL đổi từ ngoài (back/forward, xoá) → ô hiện đúng giá trị.
  useEffect(() => setText(search.q ?? ''), [search.q])

  return (
    <div data-tour='customers-search' className='relative w-full max-w-md'>
      <Search className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2' />
      <Input
        className='h-8 ps-8 pe-9'
        placeholder='Theo mã, tên, số điện thoại'
        aria-label='Tìm khách hàng theo mã, tên, số điện thoại'
        enterKeyHint='search'
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') patch({ q: text.trim() || undefined })
        }}
      />
      {text && (
        <Button
          variant='ghost'
          size='icon'
          className='absolute top-1/2 right-1 size-6 -translate-y-1/2'
          aria-label='Xoá tìm kiếm'
          onClick={() => {
            setText('')
            patch({ q: undefined })
          }}
        >
          <X className='size-3.5' />
        </Button>
      )}
    </div>
  )
}
