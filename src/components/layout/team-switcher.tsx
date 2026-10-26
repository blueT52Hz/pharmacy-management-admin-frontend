import { useEffect, useMemo } from 'react'
import { ChevronsUpDown, Store } from 'lucide-react'
import { useBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'
import { resolveSelectedBranch, useBranchStore } from '@/stores/branch-store'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'

/** Chọn chi nhánh đang làm việc. Danh sách đã được server lọc theo quyền. */
export function TeamSwitcher() {
  const { isMobile } = useSidebar()
  const { data, isError } = useBranches()
  const session = useAuthStore((s) => s.auth.session)
  const chainWide = session?.branchScope === 'ALL'
  // Chi nhánh của người gọi phạm vi BRANCH — có sẵn trong phiên, không phụ thuộc `branch:read`.
  const ownBranchId = session?.branchScope === 'BRANCH' ? session.user.branchIds[0] : undefined
  // Toàn chuỗi: chỉ chọn chi nhánh đang hoạt động. Phạm vi chi nhánh: BE chỉ trả đúng chi nhánh của mình —
  // giữ cả khi đã ngừng để app vẫn có chi nhánh làm việc.
  const branches = useMemo(
    () => (data ?? []).filter((b) => !chainWide || b.status === 'ACTIVE'),
    [data, chainWide]
  )
  const settled = data !== undefined || isError
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  const selectBranch = useBranchStore((s) => s.selectBranch)
  const clearBranch = useBranchStore((s) => s.clearBranch)

  // Tự chọn chi nhánh đầu tiên khi chưa chọn, hoặc khi chi nhánh đang chọn không còn nằm trong danh sách
  // (đổi tài khoản trong cùng phiên, chi nhánh vừa bị ngừng/xoá). Vai trò thiếu `branch:read` (GET /branch
  // 403) vẫn làm việc ở chi nhánh trong phiên. Hết chi nhánh hợp lệ thì bỏ chọn, đừng giữ id đã ngừng.
  useEffect(() => {
    if (!settled) return
    const allowedIds = branches.length > 0 ? branches.map((b) => b.id) : ownBranchId ? [ownBranchId] : []
    const next = resolveSelectedBranch(selectedBranchId, allowedIds)
    if (next === selectedBranchId) return
    if (next) selectBranch(next)
    else clearBranch()
  }, [settled, branches, ownBranchId, selectedBranchId, selectBranch, clearBranch])

  const active = branches.find((b) => b.id === selectedBranchId) ?? branches[0]
  if (!settled) return null

  const label = (
    <>
      <div className='flex aspect-square size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
        <Store className='size-5' />
      </div>
      <div className='grid flex-1 text-start text-sm leading-tight'>
        {active ? (
          <>
            <span className='truncate font-semibold'>{active.name}</span>
            <span className='truncate text-xs'>{active.code}</span>
          </>
        ) : (
          <span className='truncate font-semibold'>
            {ownBranchId ? 'Chi nhánh của bạn' : 'Chưa có chi nhánh hoạt động'}
          </span>
        )}
      </div>
    </>
  )

  // Một chi nhánh (hoặc không có danh sách): nhãn tĩnh, không cần menu chọn.
  if (branches.length <= 1) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            size='lg'
            className='cursor-default hover:bg-transparent'
            data-testid='branch-label'
          >
            {label}
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size='lg'
              className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
              data-testid='branch-switcher'
            >
              {label}
              <ChevronsUpDown className='ms-auto' />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-(--radix-dropdown-menu-trigger-width) min-w-72 rounded-lg'
            align='start'
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className='text-xs text-muted-foreground'>
              Chi nhánh
            </DropdownMenuLabel>
            {branches.map((branch) => (
              <DropdownMenuItem
                key={branch.id}
                onClick={() => selectBranch(branch.id)}
                className='gap-3 px-2 py-2.5 text-base'
                data-testid='branch-option'
              >
                <div className='flex size-8 shrink-0 items-center justify-center rounded-md border'>
                  <Store className='size-5 shrink-0' />
                </div>
                {branch.name}
                <DropdownMenuShortcut className='text-sm'>
                  {branch.code}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
