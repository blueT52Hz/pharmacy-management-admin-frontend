import { http, HttpResponse } from 'msw'
import {
  drugBulkActionSchema, drugFavouriteInputSchema,
  type DrugBulkAction, type DrugBulkResult, type PermissionCode,
} from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { DRUG_IN_USE_MESSAGE, isDrugInUse, removeDrug } from './drugs-delete-handler'

const label = (d: { type: string; name: string }) => `${d.type === 'drug' ? 'Thuốc' : 'Hàng hóa'} ${d.name}`

/** Quyền cần cho từng thao tác hàng loạt. */
const BULK_PERMISSION: Record<DrugBulkAction['action'], PermissionCode> = {
  activate: 'product:delete',
  deactivate: 'product:delete',
  delete: 'product:delete',
  change_category: 'product:update',
}

export const drugBulkHandlers = [
  // Đánh dấu sao: chỉ là tiện ích xem danh sách → ai xem được danh mục đều bấm được.
  http.post('/api/drugs/:id/favourite', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = drugFavouriteInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const drug = store.drugs.find((d) => d.id === params.id)
    if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hàng hóa')
    drug.isFavourite = parsed.data.isFavourite
    return HttpResponse.json({ id: drug.id, isFavourite: drug.isFavourite })
  }),

  http.post('/api/drugs/bulk', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const parsed = drugBulkActionSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = parsed.data
    if (!can(auth.session, BULK_PERMISSION[input.action])) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này')
    }
    if (input.action === 'change_category' && !store.drugCategories.some((c) => c.id === input.categoryId)) {
      return apiError(400, 'VALIDATION_ERROR', 'Nhóm hàng không tồn tại')
    }

    // Làm từng hàng; hàng lỗi ghi vào failed, không chặn các hàng còn lại.
    const result: DrugBulkResult = { succeeded: 0, failed: [] }
    for (const id of new Set(input.ids)) {
      const drug = store.drugs.find((d) => d.id === id)
      if (!drug) {
        result.failed.push({ id, code: id, message: 'Không tìm thấy hàng hóa' })
        continue
      }
      if (input.action === 'delete') {
        if (isDrugInUse(id)) {
          result.failed.push({ id, code: drug.code, message: DRUG_IN_USE_MESSAGE })
          continue
        }
        removeDrug(drug, auth.user)
      } else if (input.action === 'change_category') {
        drug.categoryId = input.categoryId
        recordAudit({
          actor: auth.user, action: 'update', entityType: 'drug', entityId: id,
          entityLabel: label(drug), summary: 'Đổi nhóm hàng',
        })
      } else {
        drug.status = input.action === 'deactivate' ? 'inactive' : 'active'
        recordAudit({
          actor: auth.user, action: input.action, entityType: 'drug', entityId: id, entityLabel: label(drug),
          summary: input.action === 'deactivate' ? 'Ngừng kinh doanh' : 'Kinh doanh lại',
        })
      }
      result.succeeded++
    }
    return HttpResponse.json(result)
  }),
]
