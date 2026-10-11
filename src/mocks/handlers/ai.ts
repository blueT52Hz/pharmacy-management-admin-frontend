import { http, HttpResponse } from 'msw'
import {
  checkInteractionsRequestSchema,
  drugAnalysisRequestSchema,
  type CheckInteractionsResponse,
} from '@/api/contract'
import { analyzeDrugs } from '@/mocks/domain/drug-analysis'
import { checkInteractions } from '@/mocks/domain/interaction'
import { parseVietnameseQuery } from '@/mocks/domain/nlu'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/**
 * Các endpoint AI. Mọi vai đã đăng nhập đều dùng được (dược sĩ cần nhất, thủ
 * kho/chủ nhà thuốc cũng tra cứu). Cả hai CHỈ ĐỌC, không ghi gì vào store.
 */
export const aiHandlers = [
  // POST nhưng chỉ đọc — dùng POST vì có body.
  //
  // `patient` là DỮ LIỆU SỨC KHOẺ (tuổi, thai kỳ, bệnh nền, dị ứng). Handler này
  // KHÔNG ghi nó vào store, log, audit hay bất cứ đâu: chỉ đọc từ body, đưa vào
  // checkInteractions rồi bỏ. Cố ý không console.log request, và không trả
  // `parsed.error.issues` về để khỏi lặp lại dữ liệu người dùng gửi.
  http.post('/api/ai/drug-interactions', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = checkInteractionsRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ')
    }
    const { drugIds, patient } = parsed.data

    const missing = drugIds.find((id) => !store.drugs.some((d) => d.id === id))
    if (missing) return apiError(400, 'DRUG_NOT_FOUND', 'Có thuốc không tồn tại')

    const { warnings, blocking } = checkInteractions(drugIds, patient)
    const body: CheckInteractionsResponse = {
      warnings,
      blocking,
      checkedAt: new Date().toISOString(),
    }
    return HttpResponse.json(body)
  }),

  // Phân tích 1+ thuốc cho bệnh nhân mô tả bằng câu tự nhiên. `patientText` là
  // DỮ LIỆU SỨC KHOẺ: cùng quy tắc như trên — không ghi, không log, không trả
  // lại issues của zod.
  http.post('/api/ai/drug-analysis', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = drugAnalysisRequestSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ')
    }
    const { drugIds, patientText } = parsed.data

    const missing = drugIds.find((id) => !store.drugs.some((d) => d.id === id))
    if (missing) return apiError(400, 'DRUG_NOT_FOUND', 'Có thuốc không tồn tại')

    return HttpResponse.json(analyzeDrugs(drugIds, patientText))
  }),

  // Trả FILTER, không trả danh sách thuốc — frontend áp filter vào /drugs.
  http.get('/api/ai/drug-search', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const q = new URL(request.url).searchParams.get('q')?.trim() ?? ''
    if (!q) return apiError(400, 'VALIDATION_ERROR', 'Nhập câu cần tìm')

    return HttpResponse.json(parseVietnameseQuery(q, store.drugCategories))
  }),
]
