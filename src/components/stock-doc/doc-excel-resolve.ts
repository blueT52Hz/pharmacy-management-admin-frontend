import { resolveProductCodes, type BranchProductSearchScope, type ResolvedProduct } from '@/api/hooks/use-branch-product-search'
import { normText } from './doc-excel'
import type { ImportRowError } from './doc-excel-import-ui'

/** BE chỉ cho lưu phiếu tối đa 200 dòng (`MAX_DOCUMENT_LINES`) — chặn từ lúc đọc file, không nhập dở. */
export const MAX_DOC_LINES = 200
/** BE tra tối đa 2000 mã khác nhau mỗi lần. */
export const MAX_RESOLVE_CODES = 2000

export const RESOLVE_API_ERROR = 'Không tra được mã hàng, thử lại'

export type ResolvedMap = Map<string, ResolvedProduct>

/**
 * Tra các mã trong file qua BE (mã hàng trước, không thấy thì barcode), theo phạm vi của phiếu.
 * Lỗi gọi API → ném `RESOLVE_API_ERROR` (KHÔNG biến thành "không tìm thấy"); quá giới hạn → ném thông báo rõ.
 * Dòng trùng mã (không phân biệt hoa thường) chỉ tra một lần.
 */
export async function resolveFileCodes(codes: string[], opts: { branchId: string | null; scope: BranchProductSearchScope }): Promise<ResolvedMap> {
  const firstOf = new Map<string, string>()
  for (const c of codes) if (c.trim() && !firstOf.has(normText(c))) firstOf.set(normText(c), c.trim())
  const distinct = [...firstOf.values()]
  const map: ResolvedMap = new Map()
  if (distinct.length === 0) return map
  if (distinct.length > MAX_RESOLVE_CODES) throw new Error(`File có ${distinct.length} mã hàng, tối đa ${MAX_RESOLVE_CODES} mã mỗi lần nhập`)
  let res
  try {
    res = await resolveProductCodes({ branchId: opts.branchId, scope: opts.scope, codes: distinct })
  } catch {
    throw new Error(RESOLVE_API_ERROR)
  }
  for (const it of res.items) map.set(normText(it.code), it)
  // BE trả đúng thứ tự mã gửi: thiếu mục nào coi như lỗi tra, không phải "không có hàng".
  if (distinct.some((c) => !map.has(normText(c)))) throw new Error(RESOLVE_API_ERROR)
  return map
}

/** Chặn file có quá 200 mặt hàng khác nhau (đếm theo hàng đã tra, hai mã cùng một hàng chỉ tính một). */
export function assertMaxDocLines(map: ResolvedMap, codes: string[]) {
  const ids = new Set<string>()
  for (const c of codes) {
    const d = map.get(normText(c))?.drug
    if (d && map.get(normText(c))?.status === 'found') ids.add(d.id)
  }
  if (ids.size > MAX_DOC_LINES) throw new Error(`File có ${ids.size} mặt hàng, tối đa ${MAX_DOC_LINES} mặt hàng mỗi phiếu`)
}

/**
 * Thông báo lỗi dòng theo trạng thái; `null` = hợp lệ (found).
 * `scope` quyết định lời cho `not_in_branch`: Xuất huỷ/Xuất dùng/Trả NCC báo "chưa có trong kho",
 * Kiểm kho báo chưa có lô (editor chưa hỗ trợ dòng cho hàng chưa có lô).
 */
export function statusErrorMessage(item: ResolvedProduct, scope: BranchProductSearchScope): string | null {
  switch (item.status) {
    case 'found': return null
    case 'not_found': return 'Không có mã hàng này'
    case 'inactive': return 'Hàng đã ngừng kinh doanh'
    case 'out_of_stock': return 'Hết tồn ở chi nhánh'
    case 'not_in_branch':
      return scope === 'branch-known'
        ? 'Hàng chưa có lô ở chi nhánh, cần nhập kho trước khi kiểm'
        : 'Hàng chưa có trong kho chi nhánh'
  }
}

export type ResolvedRow<R> = R & { drugId: string; product: ResolvedProduct }

/**
 * Gắn từng dòng với hàng đã tra; dòng không hợp lệ theo trạng thái → đẩy vào `errors` và bỏ qua.
 * `allow` cho phép màn đổi luật (vd Nhập hàng không cần `hasLot`).
 */
export function attachResolved<R extends { rowNo: number; code: string }>(
  rows: R[],
  map: ResolvedMap,
  scope: BranchProductSearchScope,
  errors: ImportRowError[]
): ResolvedRow<R>[] {
  const out: ResolvedRow<R>[] = []
  for (const r of rows) {
    const item = map.get(normText(r.code))
    if (!item) {
      errors.push({ rowNo: r.rowNo, code: r.code, message: RESOLVE_API_ERROR })
      continue
    }
    const msg = statusErrorMessage(item, scope)
    if (msg || !item.drug) {
      errors.push({ rowNo: r.rowNo, code: r.code, message: msg ?? 'Không có mã hàng này' })
      continue
    }
    out.push({ ...r, drugId: item.drug.id, product: item })
  }
  return out
}

/** Ghi chú nhẹ cho dòng khớp bằng barcode: hiện mã hàng gốc. */
export function barcodeNotes<R extends { rowNo: number; code: string }>(rows: (R & { product: ResolvedProduct })[]): string[] {
  return rows
    .filter((r) => r.product.matchedBy === 'barcode' && r.product.drug)
    .map((r) => `Dòng ${r.rowNo}: barcode ${r.code} khớp hàng ${r.product.drug!.code} - ${r.product.drug!.name}`)
}

export type QtyRow = { rowNo: number; code: string; qty: number }

/**
 * Xuất huỷ / Xuất dùng nội bộ: gộp SL theo hàng (dòng trùng mã hoặc mã + barcode cùng hàng CỘNG dồn),
 * dòng lỗi theo trạng thái bị bỏ. `first` = dòng đầu của mỗi hàng, để báo lỗi sau khi editor từ chối.
 */
export function planQtyImport(rows: QtyRow[], map: ResolvedMap, scope: BranchProductSearchScope, parseErrors: ImportRowError[] = []) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, scope, errors)
  const totals: Record<string, number> = {}
  const first: Record<string, ResolvedRow<QtyRow>> = {}
  for (const r of ok) {
    totals[r.drugId] = (totals[r.drugId] ?? 0) + r.qty
    first[r.drugId] ??= r
  }
  return { ok, totals, first, errors, notes: barcodeNotes(ok) }
}

/** Sau khi editor từ chối một số hàng (không có lô dùng được trên màn): chuyển thành lỗi dòng và trừ khỏi số đã nhập. */
export function rejectedToErrors(ok: ResolvedRow<QtyRow>[], noStock: string[], message: string, errors: ImportRowError[]) {
  const bad = new Set(noStock)
  for (const r of ok) if (bad.has(r.drugId)) errors.push({ rowNo: r.rowNo, code: r.code, message })
  return ok.filter((r) => !bad.has(r.drugId)).length
}
