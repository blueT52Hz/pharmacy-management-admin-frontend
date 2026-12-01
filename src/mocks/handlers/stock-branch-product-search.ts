import { http, HttpResponse } from 'msw'
import { canAccessAllBranches, canSeeCost } from '@/lib/authz'
import { normalizeVi } from '@/lib/text'
import { beError } from '@/mocks/lib/be-error'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const SCOPES = ['chain', 'branch-known', 'branch-in-stock'] as const
type Scope = (typeof SCOPES)[number]

/** Mock `GET /stock/branch-products/search` và `POST /stock/branch-products/resolve` của BE (chỉ bật khi domain `stock` KHÔNG thật). */
export const stockBranchProductSearchHandlers = [
  http.get('/api/stock/branch-products/search', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const scope = url.searchParams.get('scope') as Scope | null
    if (!scope || !SCOPES.includes(scope)) return apiError(400, 'VALIDATION_ERROR', 'scope không hợp lệ')
    const q = (url.searchParams.get('q') ?? '').trim()
    if (q.length > 200) return apiError(400, 'VALIDATION_ERROR', 'q tối đa 200 ký tự')
    const rawLimit = Number(url.searchParams.get('limit') ?? 20)
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 20

    const s = auth.session
    let branchId = url.searchParams.get('branchId')
    if (!canAccessAllBranches(s)) {
      branchId ??= s.user.branchIds[0] ?? null
      if (!branchId || !s.user.branchIds.includes(branchId)) return beError(1506, 'Bạn không có quyền truy cập chi nhánh này')
    }

    const nq = normalizeVi(q)
    const lq = q.toLowerCase()
    const showCost = canSeeCost(s)
    const rows = store.drugs
      .filter((d) => d.status === 'active')
      .flatMap((d) => {
        const levels = store.stockLevels.filter((l) => l.drugId === d.id && (!branchId || l.branchId === branchId))
        const qty = levels.reduce((n, l) => n + l.qtyOnHand, 0)
        if (scope === 'branch-known' && levels.length === 0) return []
        if (scope === 'branch-in-stock' && qty <= 0) return []
        const barcodes = [d.barcode, ...store.drugUnitConversions.filter((c) => c.drugId === d.id).map((c) => c.barcode)]
          .filter((b): b is string => Boolean(b))
        const match = !q || d.code.toLowerCase().includes(lq) || normalizeVi(d.name).includes(nq)
          || barcodes.some((b) => b.toLowerCase().includes(lq)) || d.registrationNumber.toLowerCase().includes(lq)
        if (!match) return []
        const rank = q && (d.code.toLowerCase() === lq || barcodes.some((b) => b.toLowerCase() === lq)) ? 0
          : q && d.code.toLowerCase().startsWith(lq) ? 1
          : q && normalizeVi(d.name).startsWith(nq) ? 2 : 3
        const unit = store.units.find((u) => u.id === d.baseUnitId)
        const cost = branchId ? store.drugCosts.find((c) => c.drugId === d.id && c.branchId === branchId) : undefined
        return [{
          rank,
          hit: {
            id: d.id, code: d.code, name: d.name, barcode: d.barcode ?? '', registrationNumber: d.registrationNumber,
            image: d.images?.[0] ?? null, type: d.type, status: 'ACTIVE',
            unit: { id: d.baseUnitId, code: unit?.code ?? '', name: unit?.name ?? '' },
            qtyOnHand: qty, hasLot: levels.length > 0, // cùng cách tính với resolve: có dòng tồn ở phạm vi
            lastPurchaseCost: showCost && cost ? cost.lastPurchaseCost : null,
            avgCost: showCost && cost ? cost.avgCost : null,
          },
        }]
      })
      .sort((a, b) => a.rank - b.rank || a.hit.name.localeCompare(b.hit.name, 'vi'))
    return HttpResponse.json({
      hits: rows.slice(0, limit).map((r) => r.hit), limit, hasMore: rows.length > limit, branchId, scope,
    })
  }),

  http.post('/api/stock/branch-products/resolve', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const body = (await request.json().catch(() => null)) as { branchId?: string; scope?: string; codes?: unknown } | null
    const scope = body?.scope as Scope | undefined
    if (!scope || !SCOPES.includes(scope)) return apiError(400, 'VALIDATION_ERROR', 'scope không hợp lệ')
    if (!Array.isArray(body?.codes) || body.codes.some((c) => typeof c !== 'string')) return apiError(400, 'VALIDATION_ERROR', 'codes không hợp lệ')
    // Chuẩn hoá như BE: trim + gộp khoảng trắng trong, bỏ trống, bỏ trùng không phân biệt hoa thường.
    const seen = new Set<string>()
    const codes: string[] = []
    for (const raw of body.codes as string[]) {
      const c = raw.trim().replace(/\s+/g, ' ')
      if (!c || seen.has(c.toLowerCase())) continue
      if (c.length > 50) return apiError(400, 'VALIDATION_ERROR', 'Mỗi mã tối đa 50 ký tự')
      seen.add(c.toLowerCase())
      codes.push(c)
    }
    if (codes.length > 2000) return beError(1002, 'Tối đa 2000 mã khác nhau mỗi lần tra')

    const s = auth.session
    let branchId = body?.branchId ?? null
    if (!canAccessAllBranches(s)) {
      branchId ??= s.user.branchIds[0] ?? null
      if (!branchId || !s.user.branchIds.includes(branchId)) return beError(1506, 'Bạn không có quyền truy cập chi nhánh này')
    }
    const showCost = canSeeCost(s)
    const barcodesOf = (drugId: string, own?: string) =>
      [own, ...store.drugUnitConversions.filter((c) => c.drugId === drugId).map((c) => c.barcode)].filter((b): b is string => Boolean(b))

    const items = codes.map((code) => {
      const lc = code.toLowerCase()
      let drug = store.drugs.find((d) => d.code.toLowerCase() === lc)
      let matchedBy: 'code' | 'barcode' | null = drug ? 'code' : null
      if (!drug) {
        drug = store.drugs.find((d) => barcodesOf(d.id, d.barcode).some((b) => b.toLowerCase() === lc))
        if (drug) matchedBy = 'barcode'
      }
      if (!drug) return { code, status: 'not_found', matchedBy: null }
      const levels = store.stockLevels.filter((l) => l.drugId === drug.id && (!branchId || l.branchId === branchId))
      const qty = levels.reduce((n, l) => n + l.qtyOnHand, 0)
      const unit = store.units.find((u) => u.id === drug.baseUnitId)
      const cost = branchId ? store.drugCosts.find((c) => c.drugId === drug.id && c.branchId === branchId) : undefined
      const hit = {
        id: drug.id, code: drug.code, name: drug.name, barcode: drug.barcode ?? '', registrationNumber: drug.registrationNumber,
        image: drug.images?.[0] ?? null, type: drug.type, status: drug.status === 'active' ? 'ACTIVE' : 'INACTIVE',
        unit: { id: drug.baseUnitId, code: unit?.code ?? '', name: unit?.name ?? '' },
        qtyOnHand: qty, hasLot: levels.length > 0,
        lastPurchaseCost: showCost && cost ? cost.lastPurchaseCost : null,
        avgCost: showCost && cost ? cost.avgCost : null,
      }
      let status = 'found'
      if (drug.status !== 'active') status = 'inactive'
      else if (scope !== 'chain' && levels.length === 0) status = 'not_in_branch'
      else if (scope === 'branch-in-stock' && qty <= 0) status = 'out_of_stock'
      return { code, status, matchedBy, drug: hit }
    })
    return HttpResponse.json({ branchId, scope, total: items.length, items })
  }),
]
