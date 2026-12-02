import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { AxiosError } from 'axios'
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { isSessionEnded, markSessionEndedLocally, onSessionRevoked } from '@/api/session-revoked'
import { handleServerError } from '@/lib/handle-server-error'
import { SERVER_ERROR_TOAST_ID, serverErrorMessage, shouldRetryQuery } from '@/lib/query-server-error'
import { startMocks } from '@/mocks/browser'
import { DirectionProvider } from './context/direction-provider'
import { FontProvider } from './context/font-provider'
import { ThemeProvider } from './context/theme-provider'
// Generated Routes
import { routeTree } from './routeTree.gen'
// Styles
import './styles/index.css'

const SESSION_EXPIRED_TOAST_ID = 'session-expired'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // F13: một luật cho dev và prod — chỉ lỗi tạm thời (mạng, 5xx), tối đa 2 lần.
      retry: shouldRetryQuery,
      refetchOnWindowFocus: import.meta.env.PROD,
      staleTime: 10 * 1000, // 10s
    },
    mutations: {
      onError: (error) => {
        // Phiên đã kết thúc (bị thu hồi / tự đăng xuất): đang chuyển về trang đăng nhập, không báo lỗi chung.
        if (error instanceof AxiosError && error.response?.status === 401 && isSessionEnded()) return
        handleServerError(error)

        if (error instanceof AxiosError) {
          if (error.response?.status === 304) {
            toast.error('Nội dung chưa thay đổi!')
          }
        }
      },
    },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof AxiosError) {
        // Đợt 401 đã xử lý (phiên bị thu hồi có lý do — listener bên dưới lo; hoặc truy vấn khác đã báo): bỏ qua,
        // nhiều truy vấn cùng 401 chỉ báo và điều hướng MỘT lần.
        if (error.response?.status === 401 && !isSessionEnded()) {
          markSessionEndedLocally()
          toast.error('Phiên đăng nhập đã hết hạn!', { id: SESSION_EXPIRED_TOAST_ID })
          useAuthStore.getState().auth.reset()
          // Cache đã lọc theo quyền của phiên cũ — không giữ lại cho người kế tiếp.
          queryClient.clear()
          const redirect = `${router.history.location.href}`
          router.navigate({ to: '/sign-in', search: { redirect } })
        }
        // F5: lỗi máy chủ chỉ báo một toast chung (gộp theo id), KHÔNG điều hướng sang /500 — màn đang làm
        // (vd POS đang có giỏ) giữ nguyên, từng màn tự hiện lỗi / nút thử lại của nó.
        const serverError = serverErrorMessage(error)
        if (serverError) toast.error(serverError, { id: SERVER_ERROR_TOAST_ID })
        if (error.response?.status === 403) {
          // router.navigate("/forbidden", { replace: true });
        }
      }
    },
  }),
})

// Create a new router instance
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

/**
 * Đa phiên: phiên bị thu hồi (quá 5 thiết bị, đổi mật khẩu, bị đăng xuất từ thiết bị khác...) — interceptor gọi đúng
 * MỘT lần mỗi đợt. Câu báo lý do đã nằm trong store, trang đăng nhập tự hiện. Thứ tự như useEndSession: rời trang
 * TRƯỚC rồi mới xoá phiên + cache. Chưa vào app (F5, beforeLoad đang refresh) thì beforeLoad tự chuyển về đăng nhập.
 */
onSessionRevoked(() => {
  if (!useAuthStore.getState().auth.session) return
  const redirect = `${router.history.location.href}`
  void router.navigate({ to: '/sign-in', search: { redirect }, replace: true }).then(() => {
    useAuthStore.getState().auth.reset()
    queryClient.clear()
  })
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// Render the app. Mock worker must be ready BEFORE first render/request.
async function bootstrap() {
  await startMocks()

  const rootElement = document.getElementById('root')!
  if (!rootElement.innerHTML) {
    const root = ReactDOM.createRoot(rootElement)
    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <FontProvider>
              <DirectionProvider>
                <RouterProvider router={router} />
              </DirectionProvider>
            </FontProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </StrictMode>
    )
  }
}

void bootstrap()
