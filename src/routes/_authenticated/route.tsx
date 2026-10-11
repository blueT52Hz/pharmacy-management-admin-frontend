import { createFileRoute, redirect } from '@tanstack/react-router'
import { fetchSession } from '@/api/hooks/use-auth'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'

export const Route = createFileRoute('/_authenticated')({
  // beforeLoad của route cha chạy XONG rồi mới tới route con, nên mọi
  // requirePermission() bên dưới luôn thấy session đã nạp.
  beforeLoad: async ({ location }) => {
    const { accessToken, session, setSession, reset } = useAuthStore.getState().auth
    const toSignIn = () => redirect({ to: '/sign-in', search: { redirect: location.href } })

    if (!accessToken) throw toSignIn()
    // Store không persist session: reload trang thì phải hỏi lại server.
    if (session) return
    try {
      setSession(await fetchSession())
    } catch {
      reset()
      throw toSignIn()
    }
  },
  component: AuthenticatedLayout,
})
