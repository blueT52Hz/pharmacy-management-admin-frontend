import { afterAll, afterEach, beforeAll } from 'vitest'
import { onlyApiUnhandled, worker } from '@/mocks/browser'
import { resetStore } from '@/mocks/store'

beforeAll(async () => {
  // Chỉ báo lỗi cho /api chưa có handler. Dùng 'error' trần sẽ làm đỏ
  // cả request module của vitest/Vite, vì worker intercept mọi fetch.
  await worker.start({
    onUnhandledRequest: onlyApiUnhandled('error'),
    quiet: true,
  })
})

// Mỗi test bắt đầu từ state sạch — nếu không, test chạy trước làm bẩn test sau.
afterEach(() => {
  worker.resetHandlers()
  resetStore()
})

afterAll(() => worker.stop())
