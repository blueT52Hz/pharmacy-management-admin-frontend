import { useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useSyncDrugCatalog, type DrugSyncResult } from '@/api/hooks/use-national-drugs'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'

const successMessage = (r: DrugSyncResult) =>
  `Đã đồng bộ ${r.total} thuốc · ${r.deactivated} ngừng hiệu lực · ${r.productsUpdated} hàng hoá cập nhật cờ kê đơn`

/**
 * "Đồng bộ CSDL Dược": kéo danh mục thuốc từ nguồn về BE (`POST /drug/sync`). Chỉ hiện khi màn đọc danh mục BE
 * (`national-drug` thật) và người dùng có `drug:sync`. Lỗi 1609 (sẽ ngừng hiệu lực quá 10% thuốc — nghi nguồn trả
 * thiếu) hỏi lại rồi gửi `force=true`.
 */
export function NationalDrugsSyncButton() {
  const canSync = useCan('drug:sync')
  const sync = useSyncDrugCatalog()
  const [suspicious, setSuspicious] = useState<string | null>(null)

  if (!canSync || !isRealDomain('national-drug')) return null

  const run = (force: boolean) =>
    sync.mutate(force, {
      onSuccess: (r) => {
        setSuspicious(null)
        toast.success(successMessage(r))
      },
      onError: (error) => {
        const apiError = getApiError(error)
        switch (apiError?.code) {
          case 'DRUG_SYNC_SUSPICIOUS':
            setSuspicious(apiError.message)
            return
          case 'DRUG_SYNC_IN_PROGRESS':
            toast.warning('Đang có người đồng bộ danh mục, vui lòng chờ rồi thử lại')
            break
          case 'DRUG_SOURCE_UNAVAILABLE':
            toast.error('Không kết nối được nguồn CSDL Dược, thử lại sau')
            break
          default:
            toast.error(apiError?.message ?? 'Đồng bộ danh mục thất bại, vui lòng thử lại')
        }
        setSuspicious(null)
      },
    })

  return (
    <>
      <Button data-tour='national-drugs-sync' variant='outline' size='sm' onClick={() => run(false)} disabled={sync.isPending}>
        {sync.isPending ? <Loader2 className='size-4 animate-spin' /> : <RefreshCw className='size-4' />}
        {sync.isPending ? 'Đang đồng bộ...' : 'Đồng bộ CSDL Dược'}
      </Button>
      <ConfirmDialog
        open={suspicious !== null}
        onOpenChange={(open) => !open && !sync.isPending && setSuspicious(null)}
        title='Xác nhận đồng bộ'
        desc={suspicious ?? ''}
        confirmText='Vẫn đồng bộ'
        destructive
        isLoading={sync.isPending}
        handleConfirm={() => run(true)}
      />
    </>
  )
}
