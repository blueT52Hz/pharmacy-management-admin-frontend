import type { ReactNode } from 'react'
import { useMatches } from '@tanstack/react-router'
import { Network, Store } from 'lucide-react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useChainViewActive } from '@/stores/branch-store'
import { isChainViewRoute } from '@/config/chain-view-routes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useBranchScopeSwitch } from './use-branch-scope-switch'

/**
 * Cổng Toàn chuỗi, đặt ở layout: route đang render KHÔNG nằm trong `CHAIN_VIEW_ROUTES` mà đang ở Toàn chuỗi → hiện
 * thẻ "chọn chi nhánh" thay cho màn, KHÔNG render màn bên dưới (màn không gọi API / ghi dữ liệu với chi nhánh ngầm).
 * Xét route đang render (useMatches), không xét URL — cùng lý do `AuthenticatedLayout`.
 */
export function ChainViewGate({ children }: { children: ReactNode }) {
  const chain = useChainViewActive()
  const routeId = useMatches({ select: (ms) => ms[ms.length - 1]?.routeId ?? '' })
  if (!chain || isChainViewRoute(routeId)) return <>{children}</>
  return <ChainViewBlocked />
}

/** Thẻ chặn: chọn chi nhánh → tắt Toàn chuỗi + đặt chi nhánh làm việc, màn hiện lại ngay. */
export function ChainViewBlocked() {
  const { branches, isLoading } = useWorkingBranches()
  const { request } = useBranchScopeSwitch()
  return (
    <main id='content' className='flex flex-1 items-start justify-center p-4 sm:p-8' data-testid='chain-view-gate'>
      <Card className='w-full max-w-lg'>
        <CardHeader>
          <div className='mb-2 flex size-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600'>
            <Network className='size-5' />
          </div>
          <CardTitle>Màn này làm việc trên một chi nhánh</CardTitle>
          <CardDescription>
            Bạn đang ở chế độ Toàn chuỗi (chỉ xem). Chọn chi nhánh để tiếp tục — mọi thao tác ở màn này sẽ thuộc chi
            nhánh bạn chọn.
          </CardDescription>
        </CardHeader>
        <CardContent className='grid gap-2'>
          {isLoading && <p className='text-muted-foreground text-sm'>Đang tải danh sách chi nhánh…</p>}
          {branches.map((b) => (
            <Button
              key={b.id}
              variant='outline'
              className='h-auto justify-start gap-3 py-2.5'
              onClick={() => request({ kind: 'branch', id: b.id })}
              data-testid='chain-view-gate-branch'
            >
              <Store className='size-4 shrink-0' />
              <span className='flex-1 truncate text-start'>{b.name}</span>
              <span className='text-muted-foreground font-mono text-xs'>{b.code}</span>
            </Button>
          ))}
        </CardContent>
      </Card>
    </main>
  )
}
