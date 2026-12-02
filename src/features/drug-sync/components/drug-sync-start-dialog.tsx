import { useState } from 'react'
import { Play } from 'lucide-react'
import { toast } from 'sonner'
import { useStartDrugSync } from '@/api/hooks/use-drug-sync'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { getApiError } from '@/lib/get-api-error'
import { isSyncInProgressError, toastDrugSyncError } from './drug-sync-errors'

export type SyncTarget = 'DRUGS' | 'UNITS'

interface DrugSyncStartFormProps {
  target: SyncTarget
  onStarted: (runId: string) => void
  onAlreadyRunning: () => void
  onCancel: () => void
}

/** Nội dung form bắt đầu đồng bộ (nằm trong dialog của `DrugSyncLauncher`, bấm Bắt đầu sẽ chuyển ngay sang tiến trình). */
export function DrugSyncStartForm({ target, onStarted, onAlreadyRunning, onCancel }: DrugSyncStartFormProps) {
  const start = useStartDrugSync()
  const [force, setForce] = useState(false)
  const isDrugs = target === 'DRUGS'

  const submit = () =>
    start.mutate(
      isDrugs ? { kind: 'FULL', ...(force ? { force: true } : {}) } : { kind: 'UNITS' },
      {
        onSuccess: ({ runId }) => {
          toast.success(isDrugs ? 'Đã bắt đầu đồng bộ danh mục thuốc' : 'Đã bắt đầu đồng bộ đơn vị tính')
          onStarted(runId)
        },
        onError: (err) => {
          if (isSyncInProgressError(err)) {
            onAlreadyRunning()
          } else if (String(getApiError(err)?.code) === '1607' || getApiError(err)?.code === 'DRUG_SOURCE_UNAVAILABLE') {
            // BE kiểm tra kết nối ngay lúc bấm: chưa tạo đợt nào.
            toast.error('Không kết nối được CSDL Dược nên chưa bắt đầu đồng bộ. Kiểm tra kết nối mạng rồi thử lại.')
          } else {
            toastDrugSyncError(err, 'Không bắt đầu được đợt đồng bộ')
          }
        },
      }
    )

  return (
    <>
      <DialogHeader className='text-start'>
        <DialogTitle>{isDrugs ? 'Đồng bộ danh mục thuốc' : 'Đồng bộ đơn vị tính'}</DialogTitle>
        <DialogDescription>
          {isDrugs
            ? 'Đồng bộ đơn vị tính trước, sau đó tải lại toàn bộ danh mục thuốc từ CSDL Dược; có thể mất nhiều phút. Thuốc không còn trên nguồn sẽ chuyển ngừng hiệu lực.'
            : 'Tải danh mục đơn vị tính từ CSDL Dược, tự ghép với đơn vị nội bộ trùng tên.'}
        </DialogDescription>
      </DialogHeader>

      {isDrugs && (
        <label className='flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-sm'>
          <Checkbox checked={force} onCheckedChange={(v) => setForce(v === true)} className='mt-0.5' />
          <span>Bỏ qua cảnh báo an toàn (ép chạy dù nghi nguồn trả thiếu dữ liệu)</span>
        </label>
      )}

      <DialogFooter className='gap-2 sm:gap-2'>
        <Button variant='outline' onClick={onCancel} disabled={start.isPending}>
          Huỷ
        </Button>
        <Button onClick={submit} disabled={start.isPending}>
          <Play className='size-4' /> {start.isPending ? 'Đang kiểm tra kết nối...' : 'Bắt đầu'}
        </Button>
      </DialogFooter>
    </>
  )
}
