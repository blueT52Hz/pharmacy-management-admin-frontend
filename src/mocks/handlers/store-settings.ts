import { http, HttpResponse } from 'msw'
import {
  CUSTOMER_REQUIRED_FIELD_LABELS, CUSTOMER_REQUIRED_FIELDS,
  updateStoreSettingsSchema, type PermissionCode, type StoreSettings, type UpdateStoreSettingsInput,
} from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Quyền cần cho từng khoá: thiết lập hàng hóa/mua hàng → sửa hàng hóa; thiết lập KH → sửa khách hàng. */
const PERM_OF: Record<keyof UpdateStoreSettingsInput, PermissionCode> = {
  trackLotsEnabled: 'product:update',
  purchaseExpenseEnabled: 'product:update',
  customerByBranch: 'customer:update',
  customerRequiredFields: 'customer:update',
}

/** Nội dung nhật ký khi thiết lập KH đổi; null = không đổi gì. */
function customerSettingsSummary(prev: StoreSettings, next: StoreSettings): string | null {
  const parts: string[] = []
  if (prev.customerByBranch !== next.customerByBranch)
    parts.push(`${next.customerByBranch ? 'Bật' : 'Tắt'} quản lý khách hàng theo chi nhánh`)
  const req = next.customerRequiredFields
  if (CUSTOMER_REQUIRED_FIELDS.some((f) => prev.customerRequiredFields[f] !== req[f])) {
    const on = CUSTOMER_REQUIRED_FIELDS.filter((f) => req[f]).map((f) => CUSTOMER_REQUIRED_FIELD_LABELS[f])
    parts.push(`Thông tin bắt buộc: Tên khách hàng${on.length ? `, ${on.join(', ')}` : ''}`)
  }
  return parts.length ? parts.join('; ') : null
}

/** Thiết lập cửa hàng: ai đăng nhập cũng đọc được (form hàng/KH cần biết); sửa cần quyền theo từng khoá. */
export const storeSettingsHandlers = [
  http.get('/api/store-settings', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.settings)
  }),

  http.put('/api/store-settings', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = updateStoreSettingsSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const keys = Object.keys(parsed.data) as (keyof UpdateStoreSettingsInput)[]
    if (keys.some((k) => !can(auth.session, PERM_OF[k]))) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền thay đổi thiết lập này')
    }
    const prev = store.settings
    store.settings = { ...prev, ...parsed.data }
    const summary = customerSettingsSummary(prev, store.settings)
    if (summary) {
      recordAudit({
        actor: auth.user, action: 'update', entityType: 'store_settings', entityId: 'customers',
        entityLabel: 'Thiết lập khách hàng', summary,
      })
    }
    return HttpResponse.json(store.settings)
  }),
]
