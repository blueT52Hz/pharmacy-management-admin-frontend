import { http, HttpResponse } from 'msw'
import {
  updateOcrSettingsSchema, type OcrSettings, type PermissionCode, type UpdateOcrSettingsInput,
} from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { requireAuth } from './auth'

/** Giá trị seed của backend. Mock không lưu chuỗi API key, chỉ nhớ đã cấu hình hay chưa. */
let settings: OcrSettings = {
  engine: 'vision',
  vision: { apiKeyConfigured: false, timeoutSeconds: 60 },
  extraction: {
    provider: 'deepseek',
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com',
    apiKeyConfigured: false,
    timeoutSeconds: 180,
  },
  sectionSplit: { enabled: false, minFound: 3 },
  image: { maxSide: 2400, quality: 85 },
  upload: { maxImages: 20, maxImageMb: 5, maxDocumentMb: 20, maxPdfPages: 30, maxImportLeaflets: 20, maxImportMb: 100 },
  feedback: { minorEditThreshold: 0.9 },
}

function authorize(request: Request, permission: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, permission)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với cấu hình hệ thống')
  return auth
}

export const ocrSettingsHandlers = [
  http.get('/api/system-settings/ocr', ({ request }) => {
    const auth = authorize(request, 'system-setting:read')
    if (auth instanceof Response) return auth
    return HttpResponse.json(settings)
  }),

  http.patch('/api/system-settings/ocr', async ({ request }) => {
    const auth = authorize(request, 'system-setting:update')
    if (auth instanceof Response) return auth
    const parsed = updateOcrSettingsSchema.safeParse(await request.json())
    // Không trả `issues` về: lỗi không được nhắc lại giá trị đã gửi.
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ')

    const { engine, sectionSplit, image, upload, feedback } = parsed.data
    const visionPatch: NonNullable<UpdateOcrSettingsInput['vision']> = parsed.data.vision ?? {}
    const extractionPatch: NonNullable<UpdateOcrSettingsInput['extraction']> = parsed.data.extraction ?? {}
    const { apiKey: visionKey, ...visionValues } = visionPatch
    const { apiKey: extractionKey, ...extractionValues } = extractionPatch
    const nextUrl = extractionValues.baseUrl
    if (nextUrl !== undefined && extractionKey === undefined && nextUrl !== settings.extraction.baseUrl) {
      return apiError(400, 'VALIDATION_ERROR', 'Đổi URL API thì phải nhập lại API key')
    }

    settings = {
      engine: engine ?? settings.engine,
      vision: {
        ...settings.vision,
        ...visionValues,
        apiKeyConfigured: settings.vision.apiKeyConfigured || visionKey !== undefined,
      },
      extraction: {
        ...settings.extraction,
        ...extractionValues,
        apiKeyConfigured: settings.extraction.apiKeyConfigured || extractionKey !== undefined,
      },
      sectionSplit: { ...settings.sectionSplit, ...sectionSplit },
      image: { ...settings.image, ...image },
      upload: { ...settings.upload, ...upload },
      feedback: { ...settings.feedback, ...feedback },
    }
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'system_setting', entityId: 'ocr',
      entityLabel: 'Cấu hình OCR', summary: 'Sửa cấu hình OCR',
    })
    return HttpResponse.json(settings)
  }),
]

export const leafletUploadLimitsHandler = http.get('/api/drug-leaflet-draft/upload-limits', ({ request }) => {
  const auth = authorize(request, 'product:create')
  if (auth instanceof Response) return auth
  return HttpResponse.json(settings.upload)
})
