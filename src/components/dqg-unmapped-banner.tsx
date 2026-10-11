import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { useDqgStatus } from '@/api/hooks/use-dqg'
import { useCan } from '@/hooks/use-can'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/**
 * Nhắc ghép mã thuốc. Chỉ người có `dqg:write` thấy: người khác không sửa được ghép mã
 * (và handler trả 403 khi ghi) nên nhắc họ chỉ gây nhiễu.
 */
export function DqgUnmappedBanner() {
  const canEdit = useCan('dqg:write')
  const { data } = useDqgStatus()
  const count = data?.unmappedDrugCount ?? 0
  if (!canEdit || count <= 0) return null

  return (
    <Alert className='border-amber-500/60 bg-amber-500/10'>
      <TriangleAlert />
      <AlertDescription className='text-foreground flex flex-wrap items-center justify-between gap-2'>
        <span>
          <strong>{count}</strong> thuốc chưa ghép mã CSDL Dược Quốc gia. Chứng từ
          chứa các thuốc này không gửi được.
        </span>
        <Button asChild size='sm' variant='outline'>
          <Link to='/dqg-mapping'>Ghép mã ngay</Link>
        </Button>
      </AlertDescription>
    </Alert>
  )
}
