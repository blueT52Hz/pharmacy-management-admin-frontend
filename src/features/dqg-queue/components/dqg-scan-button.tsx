import { ScanLine } from 'lucide-react'
import { toast } from 'sonner'
import { useScanDqgTransactions } from '@/api/hooks/use-dqg'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'

/** "Quét ngay": dựng phiếu liên thông từ sổ kho mà không chờ lịch. Chỉ người có `dqg:connect`. */
export function DqgScanButton() {
  const canScan = useCan('dqg:connect')
  const scan = useScanDqgTransactions()
  if (!canScan) return null
  return (
    <Button
      variant='outline'
      size='sm'
      disabled={scan.isPending}
      onClick={() =>
        scan.mutate(undefined, {
          onSuccess: () => toast.success('Đã quét sổ kho, danh sách được làm mới'),
          onError: (e) => toast.error(getApiError(e)?.message ?? 'Không quét được sổ kho'),
        })
      }
    >
      <ScanLine className='size-4' /> {scan.isPending ? 'Đang quét...' : 'Quét ngay'}
    </Button>
  )
}
