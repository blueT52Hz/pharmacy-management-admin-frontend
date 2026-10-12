import { http, HttpResponse } from 'msw'
import {
  DRUG_ADVANCED_SEARCH_KEYS, drugSortKeySchema,
  type DrugAdvancedSearchKey, type DrugListSummary, type DrugBranchStockRow, type DrugLotRow, type DrugSearchField,
  type StockFilter, type StockOp,
} from '@/api/contract'
import { canAccessBranch, visibleBranchIds } from '@/lib/authz'
import { filterDrugs, toDrugListItem } from '@/mocks/domain/drug-list'
import { sortDrugListItems } from '@/mocks/domain/drug-list-sort'
import { buildMovementRows } from '@/mocks/domain/drug-movements'
import { onHandByDrug } from '@/mocks/domain/stock'
import { apiError } from '@/mocks/lib/crud-handlers'
import { paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Mảng truyền dạng "a,b,c" — xem comment ở use-drugs.ts. */
const csv = (url: URL, key: string) => {
  const raw = url.searchParams.get(key)
  return raw ? raw.split(',').filter(Boolean) : []
}

const convsOf = (drugId: string) =>
  store.drugUnitConversions.filter((c) => c.drugId === drugId)

export const drugQueryHandlers = [
  http.get('/api/drugs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    // Chi nhánh ngoài quyền → không tính tồn/giá vốn (không lộ số liệu), vẫn trả danh mục.
    const scopedBranch = branchId && canAccessBranch(auth.session, branchId) ? branchId : null
    const filtered = filterDrugs(store.drugs, {
      q: url.searchParams.get('q') ?? '',
      searchField: (url.searchParams.get('searchField') ?? 'code_name') as DrugSearchField,
      categoryIds: csv(url, 'categoryIds'),
      dosageForms: csv(url, 'dosageForms'),
      statuses: csv(url, 'statuses'),
      types: csv(url, 'types'),
      supplierIds: csv(url, 'supplierIds'),
      stockFilter: (url.searchParams.get('stockFilter') ?? 'all') as StockFilter,
      stockOp: (url.searchParams.get('stockOp') ?? 'lt') as StockOp,
      stockValue: url.searchParams.get('stockValue'),
      createdFrom: url.searchParams.get('createdFrom') ?? '',
      createdTo: url.searchParams.get('createdTo') ?? '',
      locationIds: csv(url, 'locationIds'),
      advanced: Object.fromEntries(
        DRUG_ADVANCED_SEARCH_KEYS.map((k) => [k, (url.searchParams.get(k) ?? '').trim()])
      ) as Record<DrugAdvancedSearchKey, string>,
      rx: url.searchParams.get('isPrescriptionOnly'),
      trackLots: url.searchParams.get('trackLots'),
      branchId: scopedBranch,
    })
    // Tính tồn/giá trước rồi mới sort, vì sort được theo Giá vốn/Tồn kho của chi nhánh.
    const sortBy = drugSortKeySchema.safeParse(url.searchParams.get('sortBy')).data ?? null
    const sortDir = url.searchParams.get('sortDir') === 'desc' ? 'desc' : 'asc'
    const items = sortDrugListItems(filtered.map((d) => toDrugListItem(d, scopedBranch)), sortBy, sortDir)
    const page = paginate(
      items,
      Number(url.searchParams.get('page') ?? 1),
      Number(url.searchParams.get('pageSize') ?? 10)
    )
    const summary: DrugListSummary = { qtyOnHand: items.reduce((s, d) => s + d.qtyOnHand, 0) }
    return HttpResponse.json({ ...page, summary })
  }),

  http.get('/api/drugs/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const drug = store.drugs.find((d) => d.id === params.id)
    if (!drug) return apiError(404, 'NOT_FOUND', 'Không tìm thấy hàng hóa')
    return HttpResponse.json({ ...drug, conversions: convsOf(drug.id) })
  }),

  http.get('/api/drugs/:id/units', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(convsOf(String(params.id)))
  }),

  // Thẻ kho: bắt buộc chi nhánh và phải thuộc quyền xem của user.
  http.get('/api/drugs/:id/movements', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const branchId = url.searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem kho chi nhánh này')
    }
    const rows = buildMovementRows(branchId, String(params.id))
    return HttpResponse.json(
      paginate(rows, Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('pageSize') ?? 10))
    )
  }),

  // Lô còn tồn của chi nhánh, HSD tăng dần (FEFO).
  http.get('/api/drugs/:id/lots', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const branchId = new URL(request.url).searchParams.get('branchId')
    if (!branchId) return apiError(400, 'VALIDATION_ERROR', 'Thiếu chi nhánh')
    if (!canAccessBranch(auth.session, branchId)) {
      return apiError(403, 'FORBIDDEN', 'Bạn không có quyền xem kho chi nhánh này')
    }
    const rows: DrugLotRow[] = store.stockLevels
      .filter((s) => s.branchId === branchId && s.drugId === params.id && s.qtyOnHand > 0)
      .flatMap((s) => {
        const lot = store.lots.find((l) => l.id === s.lotId)
        return lot ? [{ lot, qtyOnHand: s.qtyOnHand }] : []
      })
      .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
    return HttpResponse.json(rows)
  }),

  // Tồn theo chi nhánh — chỉ chi nhánh user được xem.
  http.get('/api/drugs/:id/stock-by-branch', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    const rows: DrugBranchStockRow[] = store.branches
      .filter((b) => allowed.includes(b.id))
      .map((b) => ({ branchId: b.id, branchName: b.name, qtyOnHand: onHandByDrug(b.id, String(params.id)) }))
    return HttpResponse.json(rows)
  }),
]
