import type { StockRow } from '@/api/contract'
import { resolveProductCodes, type BranchProductSearchScope, type ResolvedProduct } from '@/api/hooks/use-branch-product-search'
import { AxiosError } from 'axios'
import { getApiError } from '@/lib/get-api-error'
import { MAX_CODE_LENGTH, cleanCode, normText } from './doc-excel'
import type { ImportRowError } from './doc-excel-import-ui'
import { usableLots, type LotRules } from './stock-doc-lot-groups'

/** BE chỉ cho lưu phiếu tối đa 200 dòng (`MAX_DOCUMENT_LINES`, giữ 200 vì khả năng chịu tải) — hằng số FE duy nhất. */
export const MAX_DOC_LINES = 200
/** BE tra tối đa 2000 mã khác nhau mỗi lần. */
export const MAX_RESOLVE_CODES = 2000

export const RESOLVE_API_ERROR = 'Không tra được mã hàng, thử lại'

export type ResolvedMap = Map<string, ResolvedProduct>

/**
 * Tra các mã trong file qua BE (mã hàng trước, không thấy thì barcode), theo phạm vi của phiếu.
 * Lỗi gọi API → ném `RESOLVE_API_ERROR` (KHÔNG biến thành "không tìm thấy"); quá giới hạn → ném thông báo rõ.
 * Dòng trùng mã (không phân biệt hoa thường) chỉ tra một lần. Mã quá dài (> `MAX_CODE_LENGTH`) bị BỎ QUA ở đây
 * (BE sẽ 400 cả lô mã); dòng đó đã báo lỗi riêng bằng `codeIssue` ở bước đọc file.
 */
export async function resolveFileCodes(codes: string[], opts: { branchId: string | null; scope: BranchProductSearchScope }): Promise<ResolvedMap> {
  const firstOf = new Map<string, string>()
  for (const c of codes) if (cleanCode(c) && cleanCode(c).length <= MAX_CODE_LENGTH && !firstOf.has(normText(c))) firstOf.set(normText(c), cleanCode(c))
  const distinct = [...firstOf.values()]
  const map: ResolvedMap = new Map()
  if (distinct.length === 0) return map
  if (opts.scope !== 'chain' && !opts.branchId) throw new Error('Chọn chi nhánh trước khi nhập file')
  if (distinct.length > MAX_RESOLVE_CODES) throw new Error(`File có ${distinct.length} mã hàng, tối đa ${MAX_RESOLVE_CODES} mã mỗi lần nhập`)
  let res
  try {
    res = await resolveProductCodes({ branchId: opts.branchId, scope: opts.scope, codes: distinct })
  } catch (e) {
    // 400 của BE có lời giải thích cụ thể (vd mã quá dài, quá 2000 mã) → hiện nguyên văn thay vì câu chung.
    const be = e instanceof AxiosError && e.response?.status === 400 ? getApiError(e)?.message : undefined
    throw new Error(be || RESOLVE_API_ERROR)
  }
  for (const it of res.items) map.set(normText(it.code), it)
  // BE trả đúng thứ tự mã gửi: thiếu mục nào coi như lỗi tra, không phải "không có hàng".
  if (distinct.some((c) => !map.has(normText(c)))) throw new Error(RESOLVE_API_ERROR)
  return map
}

/** Toast khi thêm tay (F3 / chọn hàng) mà phiếu đã đủ dòng. */
export const lineLimitMessage = () => `Phiếu đã đủ ${MAX_DOC_LINES} dòng (mỗi lô là 1 dòng), không thêm được hàng nữa. Hãy lưu phiếu này rồi tạo phiếu mới.`

/**
 * Chặn CẢ lần import (không nhập nửa vời) khi số dòng phiếu sau import vượt 200. Dòng = dòng LÔ gửi BE
 * (Xuất huỷ/Xuất dùng/Trả NCC: sau khi rải lô). `existing` = số dòng đang có trên phiếu, `adding` = số dòng file thêm.
 */
export function assertDocLineRoom(existing: number, adding: number) {
  if (existing + adding > MAX_DOC_LINES) {
    throw new Error(`Phiếu tối đa ${MAX_DOC_LINES} dòng (lô). Phiếu hiện có ${existing} dòng, file này thêm ${adding} dòng.`)
  }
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
        ? 'Hàng chưa có lô ở chi nhánh, hãy tạo phiếu Nhập hàng trước khi kiểm'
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

/** Dòng file của màn xuất theo lô (Xuất huỷ / Xuất dùng nội bộ / Trả NCC). `lot` trống = tự rải; `note`/`price` chỉ có ở màn có ô tương ứng. */
export type LotQtyRow = { rowNo: number; code: string; qty: number; lot: string; note?: string; price?: number }

/** Tên lô trên editor có thể kèm nhãn trạng thái ("L1 · Khoá") — so khớp cả khi người dùng chỉ ghi số lô. */
const sameLotNumber = (editorLot: string, fileLot: string) => {
  const a = normText(editorLot)
  const b = normText(fileLot)
  return a === b || a.startsWith(`${b} · `)
}

/**
 * Xuất huỷ / Xuất dùng nội bộ / Trả nhanh: đối chiếu từng dòng file với lô còn dùng được của hàng (`stockRows`, luật `rules`).
 * - Có Số lô: trừ đúng lô đó; lô không thuộc hàng / hết tồn / hết hạn (khi `rules` cấm) / vượt tồn còn lại → lỗi dòng.
 * - Trống Số lô: rải HSD sớm nhất trước trên phần tồn còn lại. Vượt tổng tồn: `overflow: 'error'` → lỗi dòng;
 *   `'last-lot'` → phần dư dồn vào lô cuối (ô đỏ vượt tồn để người dùng tự quyết, như thêm tay).
 * Dòng có Số lô xử lý TRƯỚC để dòng tự rải không chiếm mất lô được chỉ định; cùng hàng + cùng lô thì cộng SL.
 * `current` = SL đã có trên phiếu theo lô. Trả `add` = SL CỘNG THÊM theo lô, `notes`/`prices` = ghi chú / giá theo hàng (dòng đầu thắng).
 */
export function planLotImport(
  rows: LotQtyRow[],
  map: ResolvedMap,
  scope: BranchProductSearchScope,
  stockRows: StockRow[],
  rules: LotRules,
  current: Record<string, number>,
  overflow: 'error' | 'last-lot',
  parseErrors: ImportRowError[] = []
) {
  const errors = [...parseErrors]
  const ok = attachResolved(rows, map, scope, errors)
  const add: Record<string, number> = {}
  const accepted = new Set<number>()
  const byDrug = new Map<string, ResolvedRow<LotQtyRow>[]>()
  for (const r of ok) byDrug.set(r.drugId, [...(byDrug.get(r.drugId) ?? []), r])

  for (const [drugId, drugRows] of byDrug) {
    const lots = usableLots(stockRows, drugId, rules)
    const left = new Map(lots.map((l) => [l.lotId, (l.onHand ?? 0) - (current[l.lotId] ?? 0)]))
    const fail = (r: ResolvedRow<LotQtyRow>, message: string) => errors.push({ rowNo: r.rowNo, code: r.code, message })
    if (lots.length === 0) {
      for (const r of drugRows) {
        fail(r, rules.allowExpired ? 'Không còn lô tồn khả dụng ở chi nhánh (lô bị khoá hoặc đang giữ chỗ)' : 'Không còn lô tồn khả dụng (còn hạn) ở chi nhánh')
      }
      continue
    }
    const take = (lotId: string, n: number) => {
      add[lotId] = (add[lotId] ?? 0) + n
      left.set(lotId, (left.get(lotId) ?? 0) - n)
    }
    for (const r of drugRows.filter((x) => x.lot)) {
      const lot = lots.find((l) => sameLotNumber(l.lotNumber, r.lot))
      if (!lot) {
        const any = stockRows.filter((s) => s.drugId === drugId).find((s) => sameLotNumber(s.lot.lotNumber, r.lot))
        fail(r, !any ? `Không có lô ${r.lot} của hàng này ở chi nhánh`
          : any.qtyOnHand <= 0 ? `Lô ${r.lot} đã hết tồn`
            : `Lô ${r.lot} đã hết hạn, không dùng được`)
        continue
      }
      const avail = Math.max(0, left.get(lot.lotId) ?? 0)
      if (r.qty > avail) { fail(r, `Vượt tồn lô ${lot.lotNumber} (còn ${avail})`); continue }
      take(lot.lotId, r.qty)
      accepted.add(r.rowNo)
    }
    for (const r of drugRows.filter((x) => !x.lot)) {
      const avail = lots.reduce((n, l) => n + Math.max(0, left.get(l.lotId) ?? 0), 0)
      if (r.qty > avail && overflow === 'error') { fail(r, `Vượt tồn (còn ${avail})`); continue }
      let rest = r.qty
      for (const [i, l] of lots.entries()) {
        const n = i === lots.length - 1 && overflow === 'last-lot' ? rest : Math.min(Math.max(0, left.get(l.lotId) ?? 0), rest)
        if (n > 0) { take(l.lotId, n); rest -= n }
        if (rest === 0) break
      }
      accepted.add(r.rowNo)
    }
  }
  const good = ok.filter((r) => accepted.has(r.rowNo))
  const notes = barcodeNotes(good)
  const itemNotes: Record<string, string> = {}
  const prices: Record<string, number> = {}
  for (const r of good) {
    if (r.note) {
      if (itemNotes[r.drugId] === undefined) itemNotes[r.drugId] = r.note
      else if (itemNotes[r.drugId] !== r.note) notes.push(`Dòng ${r.rowNo}: hàng ${r.code} đã có ghi chú ở dòng trước, dùng ghi chú đó`)
    }
    if (r.price !== undefined) {
      if (prices[r.drugId] === undefined) prices[r.drugId] = r.price
      else if (prices[r.drugId] !== r.price) notes.push(`Dòng ${r.rowNo}: hàng ${r.code} đã có giá trả lại ở dòng trước, dùng giá đó`)
    }
  }
  return { add, drugIds: [...new Set(good.map((r) => r.drugId))], imported: good.length, errors: errors.sort((a, b) => a.rowNo - b.rowNo), notes, itemNotes, prices }
}

/** Số dòng lô MỚI mà `add` thêm vào phiếu (lô nhận SL mà trên phiếu chưa có SL) — để chặn vượt 200 dòng. */
export const newLotLines = (add: Record<string, number>, current: Record<string, number>) =>
  Object.entries(add).filter(([lotId, n]) => n > 0 && !(current[lotId] > 0)).length
