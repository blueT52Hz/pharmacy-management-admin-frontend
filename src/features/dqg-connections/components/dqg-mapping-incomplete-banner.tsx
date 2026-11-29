import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

/**
 * KiotViet bước 3: chưa liên kết xong danh mục thuốc thì giao dịch phát sinh
 * KHÔNG đồng bộ được. Chỉ hiện khi đã có chi nhánh kết nối và còn thuốc chưa ghép.
 */
export function DqgMappingIncompleteBanner({ unmappedDrugCount }: { unmappedDrugCount: number }) {
  return (
    <Alert data-tour='dqg-connections-mapping-banner' className='border-amber-500/60 bg-amber-500/10'>
      <TriangleAlert />
      <AlertTitle>Chưa hoàn thành liên kết thuốc</AlertTitle>
      <AlertDescription className='flex flex-wrap items-center justify-between gap-2'>
        <span>
          Còn {unmappedDrugCount} thuốc chưa ghép mã quốc gia. Chứng từ chứa các thuốc này
          chưa gửi lên CSDL Dược được.
        </span>
        <Button asChild size='sm' variant='outline'>
          <Link to='/dqg-mapping'>Liên kết thuốc</Link>
        </Button>
      </AlertDescription>
    </Alert>
  )
}
