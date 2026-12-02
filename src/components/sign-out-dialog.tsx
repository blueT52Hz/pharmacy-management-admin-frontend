import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useLocation } from '@tanstack/react-router'
import { logoutOnServer } from '@/api/hooks/use-auth'
import { markSessionEndedLocally } from '@/api/session-revoked'
import { useAuthStore } from '@/stores/auth-store'
import { ConfirmDialog } from '@/components/confirm-dialog'

interface SignOutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { auth } = useAuthStore()
  const queryClient = useQueryClient()

  const handleSignOut = async () => {
    // Thu hồi phiên ở server TRƯỚC khi xoá access token — logout cần Bearer để xác định phiên.
    await logoutOnServer()
    // Tự đăng xuất: 401 thu hồi đến muộn của request đang bay không báo "bị đăng xuất".
    markSessionEndedLocally()
    // Preserve current location for redirect after sign-in
    const currentPath = location.href
    // Rời trang TRƯỚC khi xoá token/cache: nếu xoá trước, query của trang đang mở refetch
    // không token → 401 → QueryCache báo "phiên hết hạn" và redirect lồng nhau.
    await navigate({
      to: '/sign-in',
      search: { redirect: currentPath },
      replace: true,
    })
    auth.reset()
    // Xoá cache: dữ liệu (users, roles, chi nhánh…) đã lọc theo quyền người cũ,
    // không được hiện cho người đăng nhập kế tiếp trên cùng tab.
    queryClient.clear()
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title='Đăng xuất'
      desc='Bạn có chắc muốn đăng xuất? Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng.'
      confirmText='Đăng xuất'
      destructive
      handleConfirm={handleSignOut}
      className='sm:max-w-sm'
    />
  )
}
