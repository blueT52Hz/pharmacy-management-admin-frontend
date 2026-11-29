import { useEffect, useState } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { Cross2Icon } from '@radix-ui/react-icons'
import { USER_STATUS_LABELS, userStatusSchema, type UserStatus } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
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
import type { UsersSearch } from '../users-search'

const route = getRouteApi('/_authenticated/users/')
const ALL = 'all'
// CUSTOMER do màn Khách hàng quản lý, SUPER_ADMIN không gán qua màn này.
const HIDDEN_ROLES = ['CUSTOMER', 'SUPER_ADMIN']

/** Tìm kiếm (debounce 300ms) + lọc vai trò/trạng thái; mọi thay đổi đưa về trang 1. */
export function UsersToolbar() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const { data: roles = [] } = useRoles()
  const [input, setInput] = useState(search.q ?? '')
  const debounced = useDebouncedValue(input.trim(), 300)

  const patch = (next: Partial<UsersSearch>) =>
    navigate({
      search: (prev: UsersSearch) => ({ ...prev, ...next, page: undefined }),
      replace: true,
    })

  useEffect(() => {
    if (debounced !== (search.q ?? '')) patch({ q: debounced || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const isFiltered = !!(search.q || search.roleCode || search.status || input)
  const reset = () => {
    setInput('')
    patch({ q: undefined, roleCode: undefined, status: undefined })
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <Input
        data-tour='users-search'
        placeholder='Tìm theo tên, SĐT, email...'
        value={input}
        onChange={(e) => setInput(e.target.value)}
        className='h-8 w-full sm:w-72'
      />
      <Select
        value={search.roleCode ?? ALL}
        onValueChange={(v) => patch({ roleCode: v === ALL ? undefined : v })}
      >
        <SelectTrigger data-tour='users-role-filter' size='sm' className='w-44'>
          <SelectValue placeholder='Vai trò' />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Tất cả vai trò</SelectItem>
          {roles
            .filter((r) => !HIDDEN_ROLES.includes(r.code))
            .map((r) => (
              <SelectItem key={r.code} value={r.code}>
                {r.name}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <Select
        value={search.status ?? ALL}
        onValueChange={(v) => patch({ status: v === ALL ? undefined : (v as UserStatus) })}
      >
        <SelectTrigger data-tour='users-status-filter' size='sm' className='w-40'>
          <SelectValue placeholder='Trạng thái' />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
          {userStatusSchema.options.map((s) => (
            <SelectItem key={s} value={s}>
              {USER_STATUS_LABELS[s]}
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
