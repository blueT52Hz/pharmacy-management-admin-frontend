import { http, HttpResponse } from 'msw'
import { updateDqgSettingsSchema, type DqgSettings, type PermissionCode } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { requireAuth } from './auth'

/** Giá trị seed của backend. */
let settings: DqgSettings = {
  sourceUrl: 'https://api-sandbox.csdlduoc.com.vn/v2',
  syncConcurrency: 3,
  syncRps: 5,
  syncCronEnabled: false,
  syncHistoryRetentionDays: 30,
  secretKeyConfigured: true,
}

function authorize(request: Request, permission: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, permission)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với cấu hình hệ thống')
  return auth
}

export const dqgSettingsHandlers = [
  http.get('/api/system-settings/dqg', ({ request }) => {
    const auth = authorize(request, 'system-setting:read')
    if (auth instanceof Response) return auth
    return HttpResponse.json(settings)
  }),

  http.patch('/api/system-settings/dqg', async ({ request }) => {
    const auth = authorize(request, 'system-setting:update')
    if (auth instanceof Response) return auth
    const parsed = updateDqgSettingsSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ')
    settings = { ...settings, ...parsed.data }
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'system_setting', entityId: 'dqg',
      entityLabel: 'Cấu hình liên thông CSDL Dược', summary: 'Sửa cấu hình liên thông CSDL Dược',
    })
    return HttpResponse.json(settings)
  }),
]
