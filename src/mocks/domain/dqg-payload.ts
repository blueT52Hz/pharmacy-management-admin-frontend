import {
  DQG_ERROR_UNMAPPED_DRUGS,
  type DqgDocType,
  type DqgUnmappedItem,
} from '@/api/contract'
import { store } from '@/mocks/store'
import type { DqgDraft } from './dqg-types'

/**
 * Dựng payload gửi DQG từ nháp chứng từ. Tên field là tên THẬT của spec v1.1
 * (docs/dqg-field-mapping.md mục 7, kèm số trang). Mã quốc gia được tra TẠI
 * LÚC GỬI, không phải lúc tạo nháp: người dùng có thể ghép mã giữa hai thời điểm.
 */

/** Một dòng thuốc theo spec: phiếu nhập tr.24-25, xuất tr.30-31, kiểm kho tr.36-37. */
export interface DqgWireItem {
  drug_id: string
  unit_id: string
  quantity: number
  batch_no: string
  expiry_date: string
  price?: number
  /** Chỉ phiếu kiểm kho (tr.37). */
  system_quantity?: number
  actual_quantity?: number
}

export interface DqgWirePayload {
  transaction_date: string
  /** Phiếu kiểm kho không có `reason`. */
  reason?: string
  reference_number: string
  note?: string
  /** Chỉ chuỗi nhà thuốc. stock-taking: tr.35 mục 2. */
  store_id?: string
  /** Chỉ chuỗi nhà thuốc. stock-in tr.24, stock-out tr.30, stock-taking tr.36. */
  practice_license_code?: string
  items: DqgWireItem[]
}

export type ResolveDraftResult =
  | { ok: true; payload: DqgWirePayload }
  | { ok: false; code: string; error: string; details?: unknown }

/** Thông tin chi nhánh thành viên khi dùng tài khoản cơ sở chính đẩy dữ liệu. */
export interface DqgChainContext {
  storeId: string
  practiceLicenseCode: string
}

/** Trường chuỗi theo loại phiếu: chỉ phiếu kiểm kho có `store_id`. */
const chainFields = (docType: DqgDocType, c: DqgChainContext) =>
  docType === 'stock_taking'
    ? { store_id: c.storeId, practice_license_code: c.practiceLicenseCode }
    : { practice_license_code: c.practiceLicenseCode }

/**
 * Độ dài tối đa của `batch_no`: phiếu XUẤT chỉ 20 ký tự, nhập và kiểm kho 50
 * (spec tr.30 vs tr.24, 36). Dài hơn thì CHẶN, không cắt — cắt là sai số lô.
 * Chưa xác minh đây có phải lỗi tài liệu (docs/dqg-field-mapping.md, điểm #11).
 */
const BATCH_NO_MAX: Record<DqgDocType, number> = {
  stock_in: 50,
  stock_out: 20,
  stock_taking: 50,
}
const REFERENCE_MAX = 50
const NOTE_MAX = 500

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Tra mã quốc gia cho mọi dòng. Chưa ghép → trả `UNMAPPED_DRUGS` kèm TÊN thuốc
 * cụ thể (và đơn vị nếu chỉ thiếu mã đơn vị), để người dùng biết phải ghép gì.
 * Gửi thuốc chưa ghép là gửi dữ liệu sai lên hệ thống quốc gia — không có API sửa.
 */
export function resolveDraft(
  docType: DqgDocType,
  draft: DqgDraft,
  chain?: DqgChainContext
): ResolveDraftResult {
  const unmapped: DqgUnmappedItem[] = []
  const invalid: string[] = []
  const items: DqgWireItem[] = []

  for (const [i, it] of draft.items.entries()) {
    const drug = store.drugs.find((d) => d.id === it.drugId)
    const conv = store.drugUnitConversions.find(
      (c) => c.drugId === it.drugId && c.unitId === it.unitId
    )
    const drugName = drug?.name ?? it.drugId
    const unitName = store.units.find((u) => u.id === it.unitId)?.name ?? it.unitId

    if (!drug?.nationalDrugId) {
      unmapped.push({ drugId: it.drugId, drugName, missing: 'drug' })
    } else if (!conv?.nationalUnitId) {
      unmapped.push({ drugId: it.drugId, drugName, missing: 'unit', unitName })
    }

    // Ràng buộc của spec: quantity là integer; phiếu kiểm kho cho phép 0 (đếm không còn).
    const minQty = docType === 'stock_taking' ? 0 : 1
    if (!Number.isInteger(it.quantity) || it.quantity < minQty) {
      invalid.push(`Dòng ${i + 1} (${drugName}): số lượng ${it.quantity} phải là số nguyên ≥ ${minQty}`)
    }
    // `batch_no` và `expiry_date` đều bắt buộc ở cả 3 loại phiếu (tr.24, 30-31, 36).
    if (!it.batchNo || !it.expiryDate) {
      invalid.push(`Dòng ${i + 1} (${drugName}): thiếu số lô hoặc hạn dùng`)
    }
    if (it.batchNo.length > BATCH_NO_MAX[docType]) {
      invalid.push(
        `Dòng ${i + 1} (${drugName}): số lô "${it.batchNo}" dài quá ${BATCH_NO_MAX[docType]} ký tự`
      )
    }

    items.push({
      drug_id: drug?.nationalDrugId ?? '',
      unit_id: conv?.nationalUnitId ?? '',
      quantity: it.quantity,
      batch_no: it.batchNo,
      expiry_date: it.expiryDate,
      ...(it.price !== undefined ? { price: round2(it.price) } : {}),
      ...(it.systemQuantity !== undefined ? { system_quantity: it.systemQuantity } : {}),
      ...(it.actualQuantity !== undefined ? { actual_quantity: it.actualQuantity } : {}),
    })
  }

  if (unmapped.length > 0) {
    // Một thuốc có thể lặp nhiều dòng (nhiều lô): chỉ liệt kê một lần.
    const unique = unmapped.filter(
      (u, i) =>
        unmapped.findIndex(
          (x) => x.drugId === u.drugId && x.missing === u.missing && x.unitName === u.unitName
        ) === i
    )
    const names = unique.map((u) =>
      u.missing === 'unit' ? `${u.drugName} (thiếu mã đơn vị ${u.unitName})` : u.drugName
    )
    return {
      ok: false,
      code: DQG_ERROR_UNMAPPED_DRUGS,
      error: `Chưa ghép mã quốc gia cho: ${names.join('; ')}. Hãy ghép mã ở màn hình Ghép mã thuốc rồi gửi lại.`,
      details: unique,
    }
  }

  if (draft.referenceNumber.length > REFERENCE_MAX) {
    invalid.push(`Mã chứng từ "${draft.referenceNumber}" dài quá ${REFERENCE_MAX} ký tự`)
  }
  if (chain && (chain.storeId.length > 50 || chain.practiceLicenseCode.length > 50)) {
    invalid.push('Mã chi nhánh hoặc số GCN dài quá 50 ký tự')
  }
  if (invalid.length > 0) {
    return { ok: false, code: 'INVALID_PAYLOAD', error: invalid.join('. '), details: invalid }
  }

  return {
    ok: true,
    payload: {
      transaction_date: draft.transactionDate,
      ...(draft.reason ? { reason: draft.reason } : {}),
      reference_number: draft.referenceNumber,
      ...(draft.note ? { note: draft.note.slice(0, NOTE_MAX) } : {}),
      ...(chain ? chainFields(docType, chain) : {}),
      items,
    },
  }
}
