import { Link } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

/**
 * "Đồng bộ CSDL Dược": đồng bộ chạy nền theo run nên nút chỉ dẫn tới màn `/drug-sync` (tiến độ, lịch sử). Chỉ hiện
 * khi màn đọc danh mục BE (`national-drug` thật) và người dùng có `drug:sync`.
 */
export function NationalDrugsSyncButton() {
  const canSync = useCan('drug:sync')
  if (!canSync || !isRealDomain('national-drug')) return null
  return (
    <Button data-tour='national-drugs-sync' variant='outline' size='sm' asChild>
      <Link to='/drug-sync'>
        <RefreshCw className='size-4' /> Đồng bộ CSDL Dược
      </Link>
    </Button>
  )
}
