import { useEffect, useState } from 'react'
import { ChevronDown, PersonStanding } from 'lucide-react'
import { SALES_CHANNEL_LABELS, salesChannelSchema, type SalesChannel } from '@/api/contract'
import { useUserLookup } from '@/api/hooks/use-users'
import { useAuthStore } from '@/stores/auth-store'
import { useCartStore } from '@/stores/cart-store'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Hàng đầu khung thanh toán KiotViet: người bán ▾ · kênh bán ▾ · ngày giờ. */
export function PosPaymentHeader({ disabled }: { disabled?: boolean }) {
  const me = useAuthStore((s) => s.auth.user)
  const { data: users = [] } = useUserLookup()
  const sellerId = useCartStore((s) => s.sellerId)
  const channel = useCartStore((s) => s.channel)
  const patch = useCartStore((s) => s.patch)
  const now = useNow()
  // Không có quyền xem danh sách người dùng (F18) → chỉ có chính mình để chọn.
  const active = users.filter((u) => u.status === 'ACTIVE')
  const sellers = active.length > 0 ? active : me ? [{ id: me.id, fullName: me.fullName }] : []
  const seller = sellers.find((u) => u.id === (sellerId ?? me?.id)) ?? me

  return (
    <div className='flex items-center gap-3 text-sm'>
      <DropdownMenu>
        <DropdownMenuTrigger disabled={disabled} className='flex items-center gap-1 font-medium outline-none'>
          {seller?.fullName} <ChevronDown className='size-4' />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start'>
          {sellers.map((u) => (
            <DropdownMenuItem key={u.id} onClick={() => patch({ sellerId: u.id === me?.id ? undefined : u.id })}>
              {u.fullName}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger disabled={disabled} title={SALES_CHANNEL_LABELS[channel]}
          className='text-muted-foreground flex items-center gap-0.5 outline-none'>
          <PersonStanding className='size-5' /> <ChevronDown className='size-4' />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='start'>
          {salesChannelSchema.options.map((c: SalesChannel) => (
            <DropdownMenuItem key={c} onClick={() => patch({ channel: c })}>
              {SALES_CHANNEL_LABELS[c]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <span className='text-muted-foreground ms-auto tabular-nums'>
        {now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}{' '}
        <span className='ms-2'>{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
      </span>
    </div>
  )
}

/** Đồng hồ phút (KiotViet hiện giờ hiện tại, hoá đơn ghi giờ server lúc lưu). */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return now
}
