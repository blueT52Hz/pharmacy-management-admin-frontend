import { useState } from 'react'
import { Plus, Search, UserRound, X } from 'lucide-react'
import { useCustomers } from '@/api/hooks/use-customers'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useBranchStore } from '@/stores/branch-store'
import { containsVi } from '@/lib/text'
import { cn } from '@/lib/utils'
import { CustomerFormDialog } from '@/features/customers/components/customer-form-dialog'

/** id cố định để phím F4 focus vào ô tìm khách. */
export const POS_CUSTOMER_SEARCH_ID = 'pos-customer-search'

type Props = {
  value?: string
  onChange: (customerId?: string) => void
  disabled?: boolean
}

/**
 * Ô "Tìm khách hàng (F4)" của KiotViet: gõ mã/tên/SĐT (không cần dấu) → chọn trong
 * danh sách; nút ＋ tạo khách mới. Đã chọn → hiện tên xanh kèm × để bỏ (về khách lẻ).
 */
export function CustomerCombobox({ value, onChange, disabled }: Props) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const byBranch = useStoreSettings().settings.customerByBranch
  const workingBranchId = useBranchStore((s) => s.selectedBranchId)
  // Bật "Quản lý KH theo chi nhánh" → chỉ chọn được KH của chi nhánh đang làm việc.
  const { data: choices } = useCustomers(undefined, { branchId: byBranch ? (workingBranchId ?? undefined) : undefined })
  const { data: all } = useCustomers()
  // KH đang chọn có thể đã ngừng hoạt động / khác chi nhánh — vẫn hiện tên (tra từ danh sách không lọc).
  const selected = (all ?? []).find((c) => c.id === value)
  const q = text.trim()
  const matches = (choices ?? [])
    .filter((c) => c.isActive && (!q || containsVi([c.code, c.name, c.phone].join(' '), q)))
    .slice(0, 10)

  const pick = (id: string) => {
    onChange(id)
    setText('')
    setOpen(false)
  }

  if (selected) {
    return (
      <div className='bg-muted flex h-[39px] items-center gap-2 rounded-md px-3 text-sm'>
        <UserRound className='text-muted-foreground size-4 shrink-0' />
        <span className='text-primary min-w-0 flex-1 truncate font-semibold'>{selected.name}</span>
        {!disabled && (
          <button type='button' aria-label='Bỏ chọn khách hàng' onClick={() => onChange(undefined)}>
            <X className='size-4' />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className='relative'>
      <div className='bg-muted focus-within:ring-primary flex h-[39px] items-center gap-2 rounded-md px-3 focus-within:ring-1'>
        <Search className='text-muted-foreground size-4 shrink-0' />
        <input
          id={POS_CUSTOMER_SEARCH_ID}
          autoComplete='off'
          disabled={disabled}
          value={text}
          placeholder='Tìm khách hàng (F4)'
          className='placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none'
          onChange={(e) => {
            setText(e.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, matches.length - 1))
            else if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0))
            else if (e.key === 'Enter' && matches[active]) pick(matches[active].id)
            else if (e.key === 'Escape') setOpen(false)
          }}
        />
        <button type='button' aria-label='Thêm khách hàng' title='Thêm khách hàng' disabled={disabled}
          onClick={() => setCreateOpen(true)}>
          <Plus className='size-5' />
        </button>
      </div>

      {open && q && (
        <div className='bg-popover absolute inset-x-0 top-full z-50 mt-1 max-h-80 w-[85%] overflow-y-auto rounded-md py-2 shadow-lg'>
          {matches.length === 0 ? (
            <p className='text-muted-foreground px-4 py-2 text-sm'>Không tìm thấy khách hàng</p>
          ) : (
            matches.map((c, i) => (
              <button key={c.id} type='button' onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(c.id)
                }}
                className={cn('block w-full px-6 py-2 text-start text-sm', i === active && 'bg-accent')}>
                <span className='block'>{c.name}</span>
                <span className='block'>Mã: {c.code}{c.phone ? ` · ${c.phone}` : ''}</span>
              </button>
            ))
          )}
        </div>
      )}

      <CustomerFormDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={(c) => pick(c.id)} />
    </div>
  )
}
