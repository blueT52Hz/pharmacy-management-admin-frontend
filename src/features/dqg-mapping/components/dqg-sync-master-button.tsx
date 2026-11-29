import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useSyncMasterData } from '@/api/hooks/use-dqg'
import { reportDqgError } from '@/lib/dqg-action-error'
import { Button } from '@/components/ui/button'

/**
 * Đồng bộ danh mục quốc gia (thuốc, đơn vị). BE tạo run nền (`runId`): tiến độ xem ở màn Đồng bộ CSDL Dược; bản mô
 * phỏng trả số liệu ngay.
 */
export function DqgSyncMasterButton({ variant = 'outline', label }: { variant?: 'outline' | 'ghost'; label?: string }) {
  const sync = useSyncMasterData()

  const onSync = () =>
    sync.mutate(undefined, {
      onSuccess: (r) =>
        toast.success(
          r.runId
            ? 'Đã bắt đầu đồng bộ danh mục quốc gia, chạy nền ở máy chủ'
            : `Đã đồng bộ ${r.drugCount ?? 0} thuốc, ${r.unitCount ?? 0} đơn vị quốc gia`
        ),
      onError: (e) => reportDqgError(e, 'Không đồng bộ được danh mục'),
    })

  return (
    <Button size='sm' variant={variant} className='h-8' onClick={onSync} disabled={sync.isPending}>
      <RefreshCw className={sync.isPending ? 'size-4 animate-spin' : 'size-4'} />
      {sync.isPending ? 'Đang gửi yêu cầu...' : (label ?? 'Đồng bộ danh mục')}
    </Button>
  )
}
