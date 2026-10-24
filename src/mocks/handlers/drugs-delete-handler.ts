import { http, HttpResponse } from 'msw'
import type { Drug, User } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { hasAnyMovement } from '@/mocks/domain/stock'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Hàng đã được tham chiếu ở bất kỳ chứng từ/lô/biến động kho nào → không được xoá cứng. */
export function isDrugInUse(drugId: string): boolean {
  const ref = (rows: { drugId: string }[]) => rows.some((r) => r.drugId === drugId)
  return (
    hasAnyMovement(drugId) ||
    ref(store.lots) ||
    ref(store.goodsReceiptLines) ||
    ref(store.salesOrderLines) ||
    ref(store.stockTransferLines) ||
    ref(store.stockCountLines)
  )
}

/**
 * Xoá cứng hàng hóa (như KiotViet): chỉ cho hàng chưa có phát sinh.
 * Hàng đã có giao dịch phải dùng "Ngừng kinh doanh" để giữ lịch sử.
 */
export const drugDeleteHandler = http.delete('/api/drugs/:id', ({ request, params }) => {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, 'product:delete')) {
    return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xóa hàng hóa')
  }
  const id = String(params.id)
  const drug = store.drugs.find((d) => d.id === id)
  if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hàng hóa')
  if (isDrugInUse(id)) return apiError(409, 'DRUG_IN_USE', DRUG_IN_USE_MESSAGE)
  removeDrug(drug, auth.user)
  return new HttpResponse(null, { status: 204 })
})

export const DRUG_IN_USE_MESSAGE =
  'Không thể xóa: hàng đã có phát sinh giao dịch (nhập, bán, chuyển, kiểm kho). Hãy chuyển sang Ngừng kinh doanh.'

/** Xoá hàng cùng dữ liệu phụ thuộc (quy đổi, giá vốn, dòng tồn rỗng) + ghi nhật ký. Gọi sau khi đã kiểm isDrugInUse. */
export function removeDrug(drug: Drug, actor: User) {
  const id = drug.id
  store.drugs = store.drugs.filter((d) => d.id !== id)
  store.drugUnitConversions = store.drugUnitConversions.filter((c) => c.drugId !== id)
  store.drugCosts = store.drugCosts.filter((c) => c.drugId !== id)
  store.stockLevels = store.stockLevels.filter((s) => s.drugId !== id)
  recordAudit({
    actor, action: 'delete', entityType: 'drug', entityId: id,
    entityLabel: `${drug.type === 'drug' ? 'Thuốc' : 'Hàng hóa'} ${drug.name}`, summary: 'Xóa hàng hóa',
  })
}
