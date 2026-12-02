import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { mockRevokeThisBrowser } from './handlers/auth'

export const worker = setupWorker(...handlers)

/**
 * Service worker intercept MỌI fetch, kể cả module của Vite và HMR.
 * Vì vậy chỉ cảnh báo/báo lỗi cho request vào /api — nếu không, log
 * sẽ đầy request nội bộ của dev server và che mất vấn đề thật.
 */
export const onlyApiUnhandled =
  (level: 'warn' | 'error') =>
  (request: Request, print: { warning: () => void; error: () => void }) => {
    if (!new URL(request.url).pathname.startsWith('/api')) return
    // msw's print API names the warn method `warning`, not `warn`.
    if (level === 'warn') print.warning()
    else print.error()
  }

/**
 * PHẢI await trước khi render. Nếu render trước, request đầu tiên
 * sẽ lọt ra mạng thật và báo lỗi không liên quan gì tới nguyên nhân.
 */
export async function startMocks(): Promise<void> {
  if (import.meta.env.VITE_ENABLE_MOCKS === 'false') return
  // Chế độ trộn: request tới domain BE thật cố ý không có handler — cảnh báo của MSW vừa ồn vừa in cả
  // body (kể cả mật khẩu đăng nhập) ra console, nên bỏ qua.
  const mixed = String(import.meta.env.VITE_REAL_DOMAINS ?? '').trim() !== ''
  await worker.start({ onUnhandledRequest: mixed ? 'bypass' : onlyApiUnhandled('warn') })
  if (import.meta.env.DEV) Object.assign(window, { __mockAuth: { revokeThisBrowser: mockRevokeThisBrowser } })
}
