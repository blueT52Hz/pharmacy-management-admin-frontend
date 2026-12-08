import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { History, Plus, Search, UserRound, X } from 'lucide-react'
import type { Customer } from '@/api/contract'
import { rememberPickedCustomer } from '@/api/hooks/customer-picked-cache'
import { useCustomerPicker } from '@/api/hooks/use-customer-picker'
import { useCustomers } from '@/api/hooks/use-customers'
import { isRealDomain } from '@/api/real-domains'
import { cn } from '@/lib/utils'
import { CustomerFormDialog } from '@/features/customers/components/customer-form-dialog'
import { CustomerPurchaseHistoryDialog } from './customer-purchase-history-dialog'

/** id cố định để phím F4 focus vào ô tìm khách. */
export const POS_CUSTOMER_SEARCH_ID = 'pos-customer-search'
/** Ô tìm khách trong hộp thanh toán (Bán thường): id riêng vì ô ở đầu giỏ vẫn còn phía sau. */
export const POS_PAYMENT_CUSTOMER_SEARCH_ID = 'pos-payment-customer-search'

type Props = {
  value?: string
  onChange: (customerId?: string) => void
  disabled?: boolean
  inputId?: string
}

/**
 * Ô "Tìm khách hàng (F4)" của KiotViet: gõ tên/SĐT → chọn trong danh sách; nút ＋ tạo khách mới. Đã chọn → hiện
 * tên xanh kèm × để bỏ (về khách lẻ, mặc định). Gõ đủ SĐT 10 số thì tra thêm toàn chuỗi: khách chưa liên kết chi
 * nhánh vẫn chọn được (đơn POS sẽ liên kết họ với chi nhánh). Xem use-customer-picker.ts.
 */
export function CustomerCombobox({ value, onChange, disabled, inputId = POS_CUSTOMER_SEARCH_ID }: Props) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const qc = useQueryClient()
  const { matches, unlinkedIds } = useCustomerPicker(text)
  // KH đang chọn có thể đã ngừng hoạt động - vẫn hiện tên (tra từ danh sách không lọc; bản BE: khách đã chọn/tạo).
  const { data: all } = useCustomers()
  const selected = (all ?? []).find((c) => c.id === value)
  const q = text.trim()

  const pick = (customer: Customer) => {
    // Bản BE: ghi nhớ để POS tra SĐT/tên theo id khi lập đơn (không có API "mọi khách").
    rememberPickedCustomer(qc, customer, unlinkedIds.has(customer.id))
    onChange(customer.id)
    setText('')
    setOpen(false)
  }

  if (selected) {
    return (
      <div className='bg-muted flex h-[39px] items-center gap-2 rounded-md px-3 text-sm'>
        <UserRound className='text-muted-foreground size-4 shrink-0' />
        <span className='text-primary min-w-0 flex-1 truncate font-semibold'>{selected.name}</span>
        {isRealDomain('customer') && (
          <>
            <button type='button' aria-label='Xem lịch sử mua hàng' title='Xem lịch sử mua hàng'
              onClick={() => setHistoryOpen(true)}>
              <History className='size-4' />
            </button>
            <CustomerPurchaseHistoryDialog customerId={selected.id} customerName={selected.name}
              open={historyOpen} onOpenChange={setHistoryOpen} />
          </>
        )}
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
          id={inputId}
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
            else if (e.key === 'Enter' && matches[active]) pick(matches[active])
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
                  pick(c)
                }}
                className={cn('block w-full px-6 py-2 text-start text-sm', i === active && 'bg-accent')}>
                <span className='block'>{c.name}</span>
                <span className='block'>Mã: {c.code}{c.phone ? ` · ${c.phone}` : ''}</span>
                {unlinkedIds.has(c.id) && (
                  <span className='text-muted-foreground block text-xs'>Chưa có ở chi nhánh này, sẽ được thêm khi bán</span>
                )}
              </button>
            ))
          )}
        </div>
      )}

      <CustomerFormDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={pick} />
    </div>
  )
}
