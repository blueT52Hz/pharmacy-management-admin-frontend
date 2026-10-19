import { http, HttpResponse } from 'msw'
import { createDrugSchema, updateDrugSchema, type Drug, type DrugUnitConversion } from '@/api/contract'
import { can, canAccessBranch } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { getOrCreateDefaultLot } from '@/mocks/domain/default-lot'
import { nextDrugCode } from '@/mocks/domain/drug-code'
import { applyPurchaseCost } from '@/mocks/domain/drug-cost'
import { checkDrugImages, checkDrugInput } from '@/mocks/domain/drug-input-checks'
import { hasAnyMovement, recordMovement } from '@/mocks/domain/stock'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 1000
const withUnits = (d: Drug) => ({
  ...d,
  conversions: store.drugUnitConversions.filter((c) => c.drugId === d.id),
})
const label = (d: Pick<Drug, 'type' | 'name'>) => `${d.type === 'drug' ? 'Thuốc' : 'Hàng hóa'} ${d.name}`

export const drugMutationHandlers = [
  http.post('/api/drugs', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:create')) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục hàng hóa')
    }

    const body = await request.json()
    const imageProblem = checkDrugImages(body)
    if (imageProblem) return apiError(imageProblem.status, imageProblem.code, imageProblem.message)
    const parsed = createDrugSchema.safeParse(body)
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    // Mã để trống → server sinh TH0001/HH0001. Mã vạch/tên viết tắt trim trước khi kiểm trùng.
    const input = {
      ...parsed.data,
      code: parsed.data.code.trim() || nextDrugCode(parsed.data.type),
      barcode: parsed.data.barcode.trim(),
      shortName: parsed.data.shortName.trim(),
    }

    const problem = checkDrugInput(input)
    if (problem) return apiError(problem.status, problem.code, problem.message, problem.details)
    const opening = input.openingStock
    if (opening && !canAccessBranch(auth.session, opening.branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền nhập tồn cho chi nhánh này')
    }

    if (opening && !store.branches.some((b) => b.id === opening.branchId)) {
      return apiError(400, 'VALIDATION_ERROR', 'Chi nhánh không tồn tại')
    }

    // --- Mọi kiểm tra xong mới ghi ---
    const id = `d-${++seq}`
    const { conversions, openingStock, ...rest } = input
    const drug: Drug = { ...rest, id, status: 'active', createdAt: new Date().toISOString() }
    store.drugs.push(drug)
    conversions.forEach((c, i) =>
      store.drugUnitConversions.push({ ...c, id: `${id}-c${i + 1}`, drugId: id })
    )
    if (openingStock) {
      const lot = getOrCreateDefaultLot(id)
      // Hàng mới tạo: tồn trước = 0 → recordMovement không thể âm.
      recordMovement({
        branchId: openingStock.branchId, drugId: id, lotId: lot.id, type: 'opening',
        qtyDelta: openingStock.qtyInBase, refType: 'opening', refId: id, createdBy: auth.user.id,
      })
      applyPurchaseCost({
        branchId: openingStock.branchId, drugId: id, qtyBefore: 0,
        qtyIn: openingStock.qtyInBase, unitCostBase: openingStock.unitCost,
      })
    }
    recordAudit({
      actor: auth.user, action: 'create', entityType: 'drug', entityId: id,
      entityLabel: label(drug), summary: 'Tạo mới',
    })
    return HttpResponse.json(withUnits(drug), { status: 201 })
  }),

  http.put('/api/drugs/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:update')) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục hàng hóa')
    }
    const index = store.drugs.findIndex((d) => d.id === params.id)
    if (index === -1) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hàng hóa')

    const body = await request.json()
    const imageProblem = checkDrugImages(body)
    if (imageProblem) return apiError(imageProblem.status, imageProblem.code, imageProblem.message)
    const parsed = updateDrugSchema.safeParse(body)
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const id = String(params.id)
    const existing = store.drugs[index]
    const input = {
      ...parsed.data,
      code: parsed.data.code.trim() || existing.code,
      barcode: parsed.data.barcode.trim(),
      shortName: parsed.data.shortName.trim(),
    }

    if (input.type !== existing.type) {
      return apiError(409, 'TYPE_LOCKED', 'Không thể đổi loại hàng sau khi tạo')
    }
    // Đổi đơn vị gốc / cách quản lý lô khi đã có biến động làm mọi số lượng đã lưu sai → chặn hẳn.
    const moved = hasAnyMovement(id)
    if (input.baseUnitId !== existing.baseUnitId && moved) {
      return apiError(
        409,
        'BASE_UNIT_LOCKED',
        'Không thể đổi đơn vị gốc: hàng đã có phát sinh nhập/xuất kho. Mọi số lượng đã lưu đang tính theo đơn vị gốc hiện tại.'
      )
    }
    if (input.trackLots !== existing.trackLots && moved) {
      return apiError(
        409,
        'TRACK_LOTS_LOCKED',
        'Không thể đổi cách quản lý lô: hàng đã có phát sinh nhập/xuất kho.'
      )
    }
    // Mã DQG chỉ đổi qua màn Ghép mã sau khi tạo → bỏ qua giá trị form gửi lên.
    const problem = checkDrugInput({ ...input, nationalDrugId: undefined }, id)
    if (problem) return apiError(problem.status, problem.code, problem.message, problem.details)

    // openingStock chỉ có nghĩa lúc tạo — bỏ qua khi sửa.
    const { conversions, openingStock: _ignored, nationalDrugId: _keep, ...rest } = input
    const oldName = existing.name
    store.drugs[index] = {
      ...rest, id, nationalDrugId: existing.nationalDrugId, isFavourite: existing.isFavourite, createdAt: existing.createdAt,
    }
    recordAudit({
      actor: auth.user, action: 'update', entityType: 'drug', entityId: id,
      // Nhãn ghi tên LÚC XẢY RA (tên mới); lần đổi tên được nêu rõ trong summary.
      entityLabel: label(rest),
      summary:
        oldName !== rest.name
          ? `Cập nhật thông tin, đổi tên "${oldName}" → "${rest.name}"`
          : 'Cập nhật thông tin',
    })

    // Thay toàn bộ bộ quy đổi, giữ nationalUnitId cũ theo đơn vị.
    const oldNationalUnitIds = new Map(
      store.drugUnitConversions
        .filter((c) => c.drugId === id)
        .map((c) => [c.unitId, c.nationalUnitId] as const)
    )
    store.drugUnitConversions = store.drugUnitConversions.filter((c) => c.drugId !== id)
    const fresh: DrugUnitConversion[] = conversions.map((c, i) => ({
      ...c, id: `${id}-c${i + 1}`, drugId: id, nationalUnitId: oldNationalUnitIds.get(c.unitId),
    }))
    store.drugUnitConversions.push(...fresh)
    return HttpResponse.json(withUnits(store.drugs[index]))
  }),

  // Ngừng/kinh doanh lại thay vì xoá cứng: hàng đã có lô/đã bán không được xoá.
  ...(['deactivate', 'activate'] as const).map((action) =>
    http.post(`/api/drugs/:id/${action}`, ({ request, params }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth
      if (!can(auth.session, 'product:delete')) {
        return apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục hàng hóa')
      }
      const drug = store.drugs.find((d) => d.id === params.id)
      if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hàng hóa')
      drug.status = action === 'deactivate' ? 'inactive' : 'active'
      recordAudit({
        actor: auth.user, action, entityType: 'drug', entityId: drug.id, entityLabel: label(drug),
        summary: action === 'deactivate' ? 'Ngừng kinh doanh' : 'Kinh doanh lại',
      })
      return HttpResponse.json(withUnits(drug))
    })
  ),
]
