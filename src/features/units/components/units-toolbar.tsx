import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Cross2Icon } from '@radix-ui/react-icons'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { UnitsSearch } from '../units-search'

const route = getRouteApi('/_authenticated/units/')

/** Tìm kiếm (debounce 300ms); mọi thay đổi đưa về trang 1. Đơn vị không có trạng thái nên không có bộ lọc. */
export function UnitsToolbar() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [input, setInput] = useState(search.q ?? '')
  const debounced = useDebouncedValue(input.trim(), 300)

  const patch = (next: Partial<UnitsSearch>) =>
    navigate({
      search: (prev: UnitsSearch) => ({ ...prev, ...next, page: undefined }),
      replace: true,
    })

  useEffect(() => {
    if (debounced !== (search.q ?? '')) patch({ q: debounced || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const isFiltered = !!(search.q || input)
  const reset = () => {
    setInput('')
    patch({ q: undefined })
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Input
        data-tour='units-search'
        placeholder='Tìm theo mã, tên...'
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className='h-8 w-full sm:w-72'
      />
      {isFiltered && (
        <Button variant='ghost' onClick={reset} className='h-8 px-2 lg:px-3'>
          Bỏ lọc
          <Cross2Icon className='ms-2 h-4 w-4' />
        </Button>
      )}
    </div>
  )
}
