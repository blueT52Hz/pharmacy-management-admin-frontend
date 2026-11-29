import { TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { DqgSyncMasterButton } from './dqg-sync-master-button'

/** Hiện khi không có gợi ý nào: thuốc không có trong danh mục quốc gia đã đồng bộ. */
export function DqgNotFoundNotice({ canSync }: { canSync: boolean }) {
  return (
    <Alert className='border-amber-500/60 bg-amber-500/10'>
      <TriangleAlert />
      <AlertDescription className='space-y-2'>
        <p>
          Không tìm thấy thuốc này trong danh mục quốc gia. Có thể cần đồng bộ lại
          danh mục, hoặc thuốc chưa được cấp mã.
        </p>
        {canSync && <DqgSyncMasterButton label='Đồng bộ danh mục quốc gia' />}
      </AlertDescription>
    </Alert>
  )
}
