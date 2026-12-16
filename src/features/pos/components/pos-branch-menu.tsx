import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { LayoutDashboard, Store, UserRound } from 'lucide-react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'
import { resolveSelectedBranch, useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { HelpTourButton } from '@/features/guided-tour'

/**
 * Góc phải thanh xanh: chi nhánh, tên người bán, nút mở trang quản lý ở tab mới. Không đổi chi nhánh tại POS.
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
      <span className='hidden items-center gap-1.5 whitespace-nowrap xl:flex'>
        <Store className='size-4 shrink-0' /> <span>{active?.name}</span>
      </span>
      <span className='hidden max-w-32 min-w-0 items-center gap-1.5 whitespace-nowrap font-medium lg:flex xl:max-w-40' title={userName}>
        <UserRound className='size-4 shrink-0' /> <span className='truncate'>{userName}</span>
      </span>
      <div className='flex shrink-0 items-center'>
        <HelpTourButton className='hover:bg-primary-foreground/15 hover:text-primary-foreground' />
        <Button asChild variant='ghost' size='icon' className='hover:bg-primary-foreground/15 hover:text-primary-foreground'>
          <Link to='/' target='_blank' aria-label='Trang quản lý' title='Trang quản lý'>
            <LayoutDashboard className='size-5' />
          </Link>
        </Button>
      </div>
    </div>
  )
}
