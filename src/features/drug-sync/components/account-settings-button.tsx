import { Link } from '@tanstack/react-router'
import { Settings } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

/**
 * Nút đưa tới Cài đặt → Liên thông CSDL Dược (khối tài khoản CSDL Dược của chuỗi) để sửa tài khoản khi đợt đồng bộ thất bại.
 * Chỉ người sửa được tài khoản (`dqg:connect`) mới thấy; trong hàng bấm được nên chặn sự kiện nổi lên để không mở chi tiết đợt.
 */
export function AccountSettingsButton({ className }: { className?: string }) {
  const canFix = useCan('dqg:connect')
  if (!canFix) return null
  return (
    <Button
      asChild
      size='sm'
      variant='outline'
      className={className}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Link to='/settings/dqg'>
        <Settings className='size-3.5' />
        Cài đặt tài khoản
      </Link>
    </Button>
  )
}
