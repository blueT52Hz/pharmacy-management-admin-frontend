import { http, HttpResponse } from 'msw'
import { updateStoreSettingsSchema } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Thiết lập cửa hàng: ai đăng nhập cũng đọc được (form hàng cần biết); sửa cần quyền sửa hàng hóa. */
export const storeSettingsHandlers = [
  http.get('/api/store-settings', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.settings)
  }),

  http.put('/api/store-settings', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'drug:update')) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền thay đổi thiết lập hàng hóa')
    }
    const parsed = updateStoreSettingsSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    store.settings = { ...store.settings, ...parsed.data }
    return HttpResponse.json(store.settings)
  }),
]
