import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Cross2Icon } from '@radix-ui/react-icons'
import { BRANCH_STATUS_LABELS, branchStatusSchema, type BranchStatus } from '@/api/contract'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ManufacturersSearch } from '../manufacturers-search'

const route = getRouteApi('/_authenticated/manufacturers/')
const ALL = 'all'

/** Tìm kiếm (debounce 300ms) + lọc trạng thái; mọi thay đổi đưa về trang 1. */
export function ManufacturersToolbar() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [input, setInput] = useState(search.q ?? '')
  const debounced = useDebouncedValue(input.trim(), 300)

  const patch = (next: Partial<ManufacturersSearch>) =>
    navigate({
      search: (prev: ManufacturersSearch) => ({ ...prev, ...next, page: undefined }),
      replace: true,
    })

  useEffect(() => {
    if (debounced !== (search.q ?? '')) patch({ q: debounced || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const isFiltered = !!(search.q || search.status || input)
  const reset = () => {
    setInput('')
    patch({ q: undefined, status: undefined })
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Input
        data-tour='manufacturers-search'
        placeholder='Tìm theo mã, tên, quốc gia...'
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className='h-8 w-full sm:w-72'
      />
      <Select
        value={search.status ?? ALL}
        onValueChange={(v) => patch({ status: v === ALL ? undefined : (v as BranchStatus) })}
      >
        <SelectTrigger data-tour='manufacturers-status-filter' size='sm' className='w-44'>
          <SelectValue placeholder='Trạng thái' />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
          {branchStatusSchema.options.map((s) => (
            <SelectItem key={s} value={s}>
              {BRANCH_STATUS_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isFiltered && (
        <Button variant='ghost' onClick={reset} className='h-8 px-2 lg:px-3'>
          Bỏ lọc
          <Cross2Icon className='ms-2 h-4 w-4' />
        </Button>
      )}
    </div>
  )
}
