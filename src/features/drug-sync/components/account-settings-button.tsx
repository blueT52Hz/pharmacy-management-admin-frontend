import { Link } from '@tanstack/react-router'
import { useCan } from '@/hooks/use-can'
import { cn } from '@/lib/utils'

/**
 * Link gạch chân nối ở cuối message lỗi, đưa tới Cài đặt → Liên thông CSDL Dược (khối tài khoản CSDL Dược của chuỗi) để sửa tài khoản khi đợt đồng bộ thất bại.
 * Chỉ người sửa được tài khoản (`dqg:connect`) mới thấy; trong hàng bấm được nên chặn sự kiện nổi lên để không mở chi tiết đợt.
 */
export function AccountSettingsLink({ className }: { className?: string }) {
  const canFix = useCan('dqg:connect')
  if (!canFix) return null
  return (
    <Link
      to='/settings/dqg'
      className={cn('font-medium underline underline-offset-2 hover:opacity-80', className)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      Cài đặt tài khoản
    </Link>
  )
}
