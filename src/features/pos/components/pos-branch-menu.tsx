import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, LayoutDashboard, Menu, Store } from 'lucide-react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'
import { resolveSelectedBranch, useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/**
 * Góc phải thanh xanh: tên người bán + menu ☰ (chi nhánh, về trang quản lý).
 * Màn bán chạy toàn trang, không có sidebar → tự chọn chi nhánh giống TeamSwitcher.
 */
export function PosBranchMenu() {
  const user = useAuthStore((s) => s.auth.user)
  // Cùng danh sách với sidebar: thiếu lọc thì toàn chuỗi tự chọn trúng chi nhánh đã ngừng (trống kho → mọi hàng "Hết hàng").
  const { branches } = useWorkingBranches()
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  const selectBranch = useBranchStore((s) => s.selectBranch)

  useEffect(() => {
    const next = resolveSelectedBranch(selectedBranchId, branches.map((b) => b.id))
    if (next && next !== selectedBranchId) selectBranch(next)
  }, [branches, selectedBranchId, selectBranch])

  const active = branches.find((b) => b.id === selectedBranchId)
  const userName = user?.fullName ?? user?.username

  return (
    <div className='flex min-w-0 items-center gap-2 text-sm xl:gap-3'>
      <span className='hidden max-w-40 min-w-0 items-center gap-1.5 whitespace-nowrap xl:flex' title={active?.name}>
        <Store className='size-4 shrink-0' /> <span className='truncate'>{active?.name}</span>
      </span>
      <span className='hidden max-w-32 truncate whitespace-nowrap font-medium lg:inline xl:max-w-40' title={userName}>{userName}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant='ghost' size='icon' className='hover:bg-primary-foreground/15 hover:text-primary-foreground' aria-label='Menu'>
            <Menu className='size-5' />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-64'>
          {/* Header hẹp ẩn tên chi nhánh/người dùng → xem ở đây. */}
          <DropdownMenuLabel className='font-normal'>
            <div className='truncate font-medium'>{userName}</div>
            {active && <div className='text-muted-foreground truncate text-xs'>{active.name}</div>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {branches.length > 1 && (
            <>
              <DropdownMenuLabel className='text-muted-foreground text-xs'>Chi nhánh</DropdownMenuLabel>
              {branches.map((b) => (
                <DropdownMenuItem key={b.id} onClick={() => selectBranch(b.id)}>
                  <Check className={b.id === selectedBranchId ? 'opacity-100' : 'opacity-0'} />
                  {b.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem asChild>
            <Link to='/'>
              <LayoutDashboard /> Quản lý
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
