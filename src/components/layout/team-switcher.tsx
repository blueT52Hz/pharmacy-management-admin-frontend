import { Check, ChevronsUpDown, Network, Store } from 'lucide-react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useAuthStore } from '@/stores/auth-store'
import { canUseChainView, useBranchStore, useChainViewActive } from '@/stores/branch-store'
import { useBranchScopeSwitch } from '@/components/chain-view/use-branch-scope-switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'

/**
 * Chọn chi nhánh đang làm việc. Danh sách đã được server lọc theo quyền. Vai trò toàn chuỗi có thêm mục đầu
 * "Toàn chuỗi" (chế độ XEM dữ liệu mọi chi nhánh — màn ghi bị `ChainViewGate` chặn).
 */
export function TeamSwitcher() {
  const { isMobile } = useSidebar()
  const { data, isError, branches } = useWorkingBranches()
  const session = useAuthStore((s) => s.auth.session)
  const ownBranchId = session?.branchScope === 'BRANCH' ? session.user.branchIds[0] : undefined
  const settled = data !== undefined || isError
  const selectedBranchId = useBranchStore((s) => s.selectedBranchId)
  const chainAllowed = canUseChainView(session) && branches.length > 0
  const chain = useChainViewActive()
  const { request, isCurrent, dialog } = useBranchScopeSwitch()

  const active = branches.find((b) => b.id === selectedBranchId) ?? branches[0]
  if (!settled) return null

  const label = chain ? (
    <>
      <div className='flex aspect-square size-9 items-center justify-center rounded-lg bg-amber-500 text-white'>
        <Network className='size-5' />
      </div>
      <div className='grid flex-1 text-start text-sm leading-tight' data-testid='chain-view-label'>
        <span className='truncate font-semibold'>Toàn chuỗi</span>
        <span className='truncate text-xs'>{branches.length} chi nhánh</span>
      </div>
    </>
  ) : (
    <>
      <div className='flex aspect-square size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
        <Store className='size-5' />
      </div>
      <div className='grid flex-1 text-start text-sm leading-tight'>
        {active ? (
          <>
            <span className='truncate font-semibold'>{active.name}</span>
            <span className='truncate text-xs'>{active.code}</span>
            {active.dqgConnected === false && (
              <span
                className='truncate text-xs text-amber-600 group-data-[collapsible=icon]:hidden dark:text-amber-500'
                data-testid='active-dqg-not-connected'
              >
                Chưa kết nối CSDL Dược
              </span>
            )}
          </>
        ) : (
          <span className='truncate font-semibold'>
            {ownBranchId ? 'Chi nhánh của bạn' : 'Chưa có chi nhánh hoạt động'}
          </span>
        )}
      </div>
    </>
  )

  // Một chi nhánh (hoặc không có danh sách) và không có Toàn chuỗi: nhãn tĩnh, không cần menu chọn.
  if (branches.length <= 1 && !chainAllowed) {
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
            {chainAllowed && (
              <>
                <DropdownMenuItem
                  onClick={() => request({ kind: 'all' })}
                  className='gap-3 px-2 py-2 text-sm'
                  data-testid='chain-view-option'
                >
                  <div className='flex size-8 shrink-0 items-center justify-center rounded-md border border-amber-500/60 text-amber-600'>
                    <Network className='size-4 shrink-0' />
                  </div>
                  <div className='grid min-w-0 flex-1 leading-tight'>
                    <span className='truncate'>Toàn chuỗi</span>
                    <span className='truncate text-xs text-muted-foreground'>Xem dữ liệu mọi chi nhánh</span>
                  </div>
                  {isCurrent({ kind: 'all' }) && <Check className='size-4 shrink-0' />}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel className='text-xs text-muted-foreground'>
              Chi nhánh
            </DropdownMenuLabel>
            <div className='max-h-[60vh] overflow-y-auto'>
              {branches.map((branch) => (
                <DropdownMenuItem
                  key={branch.id}
                  onClick={() => request({ kind: 'branch', id: branch.id })}
                  className='gap-3 px-2 py-2 text-sm'
                  data-testid='branch-option'
                >
                  <div className='flex size-8 shrink-0 items-center justify-center rounded-md border'>
                    <Store className='size-4 shrink-0' />
                  </div>
                  <div className='grid min-w-0 flex-1 leading-tight'>
                    <span className='flex items-baseline gap-2'>
                      <span className='min-w-0 flex-1 truncate' title={branch.name}>
                        {branch.name}
                      </span>
                      <span className='shrink-0 text-xs text-muted-foreground'>{branch.code}</span>
                    </span>
                    {branch.dqgConnected === false && (
                      <span
                        className='truncate text-xs text-amber-600 dark:text-amber-500'
                        data-testid='dqg-not-connected'
                      >
                        Chưa kết nối CSDL Dược
                      </span>
                    )}
                  </div>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        {dialog}
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
