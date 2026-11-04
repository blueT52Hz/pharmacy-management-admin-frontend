import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronsUpDown, X } from 'lucide-react'
import type { User } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useUserLookup } from '@/api/hooks/use-users'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const CHAIN_WIDE = 'Toàn chuỗi'

/**
 * Nhân viên chọn được khi đang lọc `branchIds`: nhân viên thuộc các chi nhánh đó + người toàn chuỗi (ADMIN… —
 * `branchId` null, thao tác được trên mọi chi nhánh). Không lọc chi nhánh → mọi người.
 */
export function actorsInBranches(users: User[], branchIds?: string[]): User[] {
  if (!branchIds?.length) return users
  return users.filter((u) => u.branchId === null || branchIds.includes(u.branchId))
}

/**
 * Ô "Người thực hiện" cho nhật ký / sự kiện bảo mật (BE lọc `actorId`). Danh sách nhóm theo chi nhánh, tìm được cả
 * theo tên người lẫn tên chi nhánh. `branchIds`: chi nhánh đang lọc ở màn → chỉ hiện nhân viên các chi nhánh đó;
 * người đang chọn không còn thuộc phạm vi mới thì tự bỏ chọn. Không tải được danh sách người dùng (thiếu
 * `user:read`) → ẩn ô.
 */
export function ActorFilter({ value, onChange, branchIds, className }: {
  value?: string
  onChange: (actorId: string | undefined) => void
  branchIds?: string[]
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { data: users, isError } = useUserLookup()
  const { data: branches = [] } = useBranches()
  const branchName = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches])

  const allowed = useMemo(() => actorsInBranches(users ?? [], branchIds), [users, branchIds])
  const branchKey = branchIds?.join(',') ?? ''

  // Đổi chi nhánh lọc → người đang chọn ngoài phạm vi mới thì bỏ (đồng bộ bộ lọc URL của màn cha).
  useEffect(() => {
    if (value && users && !allowed.some((u) => u.id === value)) onChange(undefined)
  }, [branchKey, users]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const byGroup = new Map<string, User[]>()
    for (const u of allowed) {
      const g = u.branchId ? (branchName.get(u.branchId) ?? 'Chi nhánh khác') : CHAIN_WIDE
      byGroup.set(g, [...(byGroup.get(g) ?? []), u])
    }
    // Chi nhánh theo tên, nhóm toàn chuỗi cuối cùng.
    return [...byGroup].sort(([a], [b]) =>
      a === CHAIN_WIDE ? 1 : b === CHAIN_WIDE ? -1 : a.localeCompare(b, 'vi')
    )
  }, [allowed, branchName])

  if (isError) return null
  const selected = users?.find((u) => u.id === value)
  const term = query.trim()

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuery('') }}>
      <div className={cn('relative w-52', className)}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-label='Người thực hiện'
            className={cn('h-8 w-full justify-between px-2.5 font-normal', selected && 'pe-8')}
          >
            <span className={cn('truncate', !selected && 'text-muted-foreground')}>
              {selected ? selected.fullName : 'Mọi người thực hiện'}
            </span>
            {!selected && <ChevronsUpDown className='size-4 shrink-0 opacity-50' />}
          </Button>
        </PopoverTrigger>
        {selected && (
          <button
            type='button'
            aria-label='Bỏ chọn người thực hiện'
            className='text-muted-foreground hover:text-foreground absolute inset-y-0 end-2 flex items-center'
            onClick={() => onChange(undefined)}
          >
            <X className='size-4' />
          </button>
        )}
      </div>
      <PopoverContent className='w-72 p-0' align='start'>
        {/* Lọc tự làm (tiếng Việt không dấu, khớp cả tên chi nhánh) thay cho bộ lọc mặc định của cmdk. */}
        <Command shouldFilter={false}>
          <CommandInput placeholder='Tìm nhân viên hoặc chi nhánh...' value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>
              {branchIds?.length ? 'Không có nhân viên nào ở chi nhánh đang lọc' : 'Không tìm thấy nhân viên'}
            </CommandEmpty>
            {groups.map(([group, members]) => {
              const shown = term && !containsVi(group, term) ? members.filter((u) => containsVi(u.fullName, term) || containsVi(u.username ?? '', term)) : members
              if (!shown.length) return null
              return (
                <CommandGroup key={group} heading={group}>
                  {shown.map((u) => (
                    <CommandItem
                      key={u.id}
                      value={u.id}
                      onSelect={() => {
                        onChange(u.id === value ? undefined : u.id)
                        setOpen(false)
                      }}
                    >
                      <Check className={cn('size-4', u.id !== value && 'invisible')} />
                      <span className='truncate'>{u.fullName}</span>
                      {u.username && <span className='text-muted-foreground ms-auto text-xs'>{u.username}</span>}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
