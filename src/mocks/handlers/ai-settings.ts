import { http, HttpResponse } from 'msw'
import { updateAiSettingsSchema, type AiSettings, type PermissionCode, type UpdateAiSettingsInput } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { requireAuth } from './auth'

/** Giá trị seed của backend. Mock không lưu chuỗi API key, chỉ nhớ đã cấu hình hay chưa. */
let settings: AiSettings = {
  summary: {
    enabled: false,
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    apiKeyConfigured: false,
    timeoutMs: 20000,
  },
}

function authorize(request: Request, permission: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, permission)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với cấu hình hệ thống')
  return auth
}

export const aiSettingsHandlers = [
  http.get('/api/system-settings/ai', ({ request }) => {
    const auth = authorize(request, 'system-setting:read')
    if (auth instanceof Response) return auth
    return HttpResponse.json(settings)
  }),

  http.patch('/api/system-settings/ai', async ({ request }) => {
    const auth = authorize(request, 'system-setting:update')
    if (auth instanceof Response) return auth
    const parsed = updateAiSettingsSchema.safeParse(await request.json())
    // Không trả `issues` về: lỗi không được nhắc lại giá trị đã gửi.
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ')

    const patch: NonNullable<UpdateAiSettingsInput['summary']> = parsed.data.summary ?? {}
    const { apiKey, ...values } = patch
    if (values.baseUrl !== undefined && apiKey === undefined && values.baseUrl !== settings.summary.baseUrl) {
      return apiError(400, 'VALIDATION_ERROR', 'Đổi URL API thì phải nhập lại API key')
    }

    settings = {
      summary: {
        ...settings.summary,
        ...values,
        apiKeyConfigured: settings.summary.apiKeyConfigured || apiKey !== undefined,
      },
    }
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'system_setting', entityId: 'ai',
      entityLabel: 'Cấu hình AI tóm tắt', summary: 'Sửa cấu hình AI tóm tắt',
    })
    return HttpResponse.json(settings)
  }),
]
