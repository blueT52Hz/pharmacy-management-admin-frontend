import { createFileRoute, redirect } from '@tanstack/react-router'
import { toast } from 'sonner'
import { NoAdminAccessError, fetchSession, logoutOnServer } from '@/api/hooks/use-auth'
import { hasAccessToken, isTransientAuthError, refreshAccessToken } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export const Route = createFileRoute('/_authenticated')({
  // beforeLoad của route cha chạy XONG rồi mới tới route con, nên mọi
  // requirePermission() bên dưới luôn thấy session đã nạp.
  beforeLoad: async ({ location }) => {
    const { session, setSession, reset } = useAuthStore.getState().auth
    const toSignIn = () => redirect({ to: '/sign-in', search: { redirect: location.href } })

    if (session && hasAccessToken()) return
    try {
      // Access token chỉ nằm trong bộ nhớ: reload trang thì đổi cookie refresh lấy token mới.
      if (!hasAccessToken()) await refreshAccessToken()
      setSession(await fetchSession())
    } catch (e) {
      // F7: lỗi tạm thời (BE giới hạn tần suất / mất mạng / máy chủ lỗi) KHÔNG phải hết phiên — giữ cookie, hiện trang
      // lỗi có nút tải lại thay vì đá về đăng nhập.
      if (isTransientAuthError(e)) throw e
      if (e instanceof NoAdminAccessError) {
        toast.error(e.message)
        await logoutOnServer()
      }
      reset()
      throw toSignIn()
    }
  },
  component: AuthenticatedLayout,
})
