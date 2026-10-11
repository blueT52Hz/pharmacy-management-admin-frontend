import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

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
  await worker.start({ onUnhandledRequest: onlyApiUnhandled('warn') })
}
