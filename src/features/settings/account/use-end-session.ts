import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { markSessionEndedLocally } from '@/api/session-revoked'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Kết thúc phiên phía client sau khi BE đã thu hồi phiên (đổi mật khẩu / đăng xuất mọi thiết bị / đăng xuất
 * thiết bị này). Tab này chủ động kết thúc nên 401 thu hồi đến muộn của request đang bay không báo "bị đăng xuất".
 * Thứ tự giống sign-out-dialog: rời trang TRƯỚC, rồi mới xoá token và cache — xoá trước thì
 * query của trang đang mở refetch không token → 401 → redirect lồng nhau.
 */
export function useEndSession() {
  const navigate = useNavigate()
  const { auth } = useAuthStore()
  const queryClient = useQueryClient()

  return async () => {
    markSessionEndedLocally()
    await navigate({ to: '/sign-in', replace: true })
    auth.reset()
    queryClient.clear()
  }
}
