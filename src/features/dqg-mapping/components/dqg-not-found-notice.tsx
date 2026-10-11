import { TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useSyncMasterData } from '@/api/hooks/use-dqg'
import { reportDqgError } from '@/lib/dqg-action-error'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/** Hiện khi không có gợi ý nào: thuốc không có trong danh mục quốc gia đã đồng bộ. */
export function DqgNotFoundNotice({ canSync }: { canSync: boolean }) {
  const sync = useSyncMasterData()

  const onSync = () =>
    sync.mutate(undefined, {
      onSuccess: (r) =>
        toast.success(`Đã đồng bộ ${r.drugCount} thuốc, ${r.unitCount} đơn vị quốc gia`),
      onError: (e) => reportDqgError(e, 'Không đồng bộ được danh mục'),
    })

  return (
    <Alert className='border-amber-500/60 bg-amber-500/10'>
      <TriangleAlert />
      <AlertDescription className='space-y-2'>
        <p>
          Không tìm thấy thuốc này trong danh mục quốc gia. Có thể cần đồng bộ lại
          danh mục, hoặc thuốc chưa được cấp mã.
        </p>
        {canSync && (
          <Button size='sm' variant='outline' onClick={onSync} disabled={sync.isPending}>
            {sync.isPending ? 'Đang đồng bộ...' : 'Đồng bộ danh mục quốc gia'}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}
