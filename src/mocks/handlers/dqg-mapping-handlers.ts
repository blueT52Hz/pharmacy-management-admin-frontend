import { http, HttpResponse } from 'msw'
import { saveMappingSchema, type DqgSyncResult } from '@/api/contract'
import { recordAudit } from '@/mocks/domain/audit'
import {
  mappingRowOf,
  suggestMappings,
} from '@/mocks/domain/dqg-mapping'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'
import { canWriteDqg, currentMode, DISABLED, FORBIDDEN_WRITE } from './dqg-shared'

/** Ghép mã thuốc/đơn vị và danh mục quốc gia. Quyền: xem mọi vai, ghi manager/owner. */
export const dqgMappingHandlers = [
  http.get('/api/integrations/dqg/mappings', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const q = url.searchParams.get('q') ?? ''
    // So chuỗi 'true' (như drugs.ts): Boolean('false') === true.
    const onlyUnmapped = url.searchParams.get('onlyUnmapped') === 'true'

    const rows = store.drugs
      .filter((d) => d.type === 'drug' && d.status === 'active')
      .filter(
        (d) =>
          !q ||
          [d.code, d.name, d.genericName, d.registrationNumber].some((f) => matchesText(f, q))
      )
      .map(mappingRowOf)
      .filter((r) => !onlyUnmapped || !r.isFullyMapped)
      .sort((a, b) => a.drugCode.localeCompare(b.drugCode))
    return HttpResponse.json(rows)
  }),

  http.get('/api/integrations/dqg/mappings/:drugId/suggestions', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const drug = store.drugs.find((d) => d.id === params.drugId)
    if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy thuốc')
    return HttpResponse.json(suggestMappings(drug, store.dqgNationalDrugs))
  }),

  // Danh mục quốc gia để người dùng tìm tay khi gợi ý không có cái đúng.
  http.get('/api/integrations/dqg/national-drugs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const q = new URL(request.url).searchParams.get('q') ?? ''
    const items = store.dqgNationalDrugs.filter(
      (n) =>
        !q ||
        [n.name, n.registrationNumber, n.activeIngredient, n.nationalDrugId].some((f) =>
          matchesText(f, q)
        )
    )
    return HttpResponse.json(items)
  }),

  http.get('/api/integrations/dqg/national-units', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.dqgNationalUnits)
  }),

  http.put('/api/integrations/dqg/mappings', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWriteDqg(auth.session)) return FORBIDDEN_WRITE()

    const parsed = saveMappingSchema.safeParse(await request.json())
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    const drug = store.drugs.find((d) => d.id === input.drugId)
    if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy thuốc')
    if (!store.dqgNationalDrugs.some((n) => n.nationalDrugId === input.nationalDrugId)) {
      return apiError(400, 'NATIONAL_DRUG_NOT_FOUND', 'Mã thuốc quốc gia không có trong danh mục')
    }

    // Kiểm hết trước, ghi sau: lỗi ở đơn vị thứ hai không được để lại thuốc đã ghép nửa chừng.
    const convs = store.drugUnitConversions.filter((c) => c.drugId === drug.id)
    for (const u of input.units) {
      if (!convs.some((c) => c.unitId === u.unitId)) {
        return apiError(400, 'UNIT_NOT_IN_DRUG', 'Có đơn vị không thuộc thuốc này')
      }
      if (!store.dqgNationalUnits.some((n) => n.nationalUnitId === u.nationalUnitId)) {
        return apiError(400, 'NATIONAL_UNIT_NOT_FOUND', 'Mã đơn vị quốc gia không có trong danh mục')
      }
    }

    drug.nationalDrugId = input.nationalDrugId
    for (const u of input.units) {
      const conv = convs.find((c) => c.unitId === u.unitId)
      if (conv) conv.nationalUnitId = u.nationalUnitId
    }
    recordAudit({
      actor: auth.user,
      action: 'update',
      entityType: 'dqg_mapping',
      entityId: drug.id,
      entityLabel: `Ghép mã ${drug.name}`,
      summary: `Ghép mã thuốc quốc gia ${input.nationalDrugId}`,
    })
    return HttpResponse.json(mappingRowOf(drug))
  }),

  http.post('/api/integrations/dqg/master-data/sync', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWriteDqg(auth.session)) return FORBIDDEN_WRITE()
    if (currentMode() === 'disabled') return DISABLED()

    // Mô phỏng: danh mục tĩnh, chỉ cập nhật mốc đồng bộ.
    store.dqgMasterDataSyncedAt = new Date().toISOString()
    const result: DqgSyncResult = {
      syncedAt: store.dqgMasterDataSyncedAt,
      drugCount: store.dqgNationalDrugs.length,
      unitCount: store.dqgNationalUnits.length,
    }
    return HttpResponse.json(result)
  }),
]
