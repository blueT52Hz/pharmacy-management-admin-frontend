import type { CreateGoodsReceiptInput } from '@/api/contract'
import type { GoodsReceiptsParams } from '@/api/hooks/use-goods-receipts'
import { BE_NO_EXPIRY, DEFAULT_LOT_NUMBER } from '@/lib/default-lot'

/**
 * Phiếu nhập FE → payload BE (ghi) + query danh sách. BE `forbidNonWhitelisted` (400): CHỈ gửi trường trong DTO.
 * Không gửi receiverId / payMethod / expenses / itemNotes / discountType / discountValue / chiết khấu dòng;
 * PUT không có branchId. Ô FE-only đã khoá ở UI — hàm này ném lỗi tiếng Việt nếu vẫn lọt dữ liệu như vậy.
 */

export interface BeReceiptPayloadContext {
  /** id quy đổi (= `ProductUnit` BE, đợt 3) của (thuốc, ĐVT); không tìm được → undefined. */
  resolveProductUnitId: (drugId: string, unitId: string) => string | undefined
}

export interface BeReceiptItemPayload {
  productId: string
  productUnitId: string
  quantity: number
  importPrice: number
  batchNumber: string
  manufacturingDate?: string
  expiryDate: string
}

export interface BeReceiptPayload {
  branchId?: string
  supplierId: string
  receivedAt?: string
  supplierInvoiceNo?: string
  supplierInvoiceDate?: string
  discountAmount: number
  vatAmount: number
  paidAmount: number
  note?: string
  items: BeReceiptItemPayload[]
}

const requireInt = (value: number, label: string) => {
  if (!Number.isInteger(value)) throw new Error(`${label} phải là số nguyên (BE không nhận số thập phân)`)
  return value
}

/** Ngày FE (YYYY-MM-DD hoặc ISO) → ISO 8601 cho `receivedAt`; không đọc được → bỏ (BE lấy lúc xác nhận). */
function toIsoDate(value: string): string | undefined {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

const dateOnly = (value: string) => value.slice(0, 10)

function toBeItems(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptItemPayload[] {
  return input.lines.map((line, i) => {
    const row = `Dòng ${i + 1}`
    const productUnitId = ctx.resolveProductUnitId(line.drugId, line.unitId)
    if (!productUnitId) throw new Error(`${row}: không xác định được đơn vị tính của thuốc`)
    if ((line.discount ?? 0) !== 0) throw new Error(`${row}: BE không hỗ trợ chiết khấu theo dòng`)
    const item: BeReceiptItemPayload = {
      productId: line.drugId,
      productUnitId,
      quantity: requireInt(line.qty, `${row}: số lượng`),
      importPrice: requireInt(line.unitCost, `${row}: giá nhập`),
      // Hàng không theo lô: lô giả + hạn 2999-12-31 (R5).
      batchNumber: DEFAULT_LOT_NUMBER,
      expiryDate: BE_NO_EXPIRY,
    }
    if (line.lotNumber.trim()) {
      if (!line.expDate) throw new Error(`${row}: thiếu hạn dùng của lô`)
      item.batchNumber = line.lotNumber.trim()
      item.expiryDate = dateOnly(line.expDate)
      if (line.mfgDate) item.manufacturingDate = dateOnly(line.mfgDate)
    }
    return item
  })
}

function toBeBody(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptPayload {
  if (input.discountType === 'percent') throw new Error('BE chỉ nhận giảm giá phiếu theo VND, không nhận %')
  const body: BeReceiptPayload = {
    supplierId: input.supplierId,
    discountAmount: requireInt(input.discountValue ?? 0, 'Giảm giá phiếu'),
    vatAmount: requireInt(input.vatAmount ?? 0, 'VAT'),
    // "Tiền trả NCC" ↔ paidAmount (R6).
    paidAmount: requireInt(input.payNow ?? 0, 'Tiền trả NCC'),
    items: toBeItems(input, ctx),
  }
  const receivedAt = toIsoDate(input.receiptDate)
  if (receivedAt) body.receivedAt = receivedAt
  if (input.invoiceNo?.trim()) body.supplierInvoiceNo = input.invoiceNo.trim()
  if (input.supplierInvoiceDate) body.supplierInvoiceDate = dateOnly(input.supplierInvoiceDate)
  if (input.note?.trim()) body.note = input.note.trim()
  return body
}

/** POST /goods-receipt. ADMIN phải truyền chi nhánh; PM/nhân viên BE tự lấy chi nhánh của mình. */
export function toBeReceiptCreate(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptPayload {
  return { branchId: input.branchId, ...toBeBody(input, ctx) }
}

/** PUT /goods-receipt/:id — thay toàn bộ nháp, KHÔNG có branchId. */
export function toBeReceiptUpdate(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptPayload {
  return toBeBody(input, ctx)
}

/**
 * Params FE → query BE. Lọc trạng thái chọn một (R9: nhiều hơn một → bỏ lọc); `search` = mã phiếu, trống thì
 * số HĐ NCC; ngày lọc theo ngày lập (R8); sort: `code`↔`code`, `receiptDate`↔`createdAt`.
 */
export function toBeReceiptQuery(params: GoodsReceiptsParams): Record<string, unknown> {
  const desc = (params.sort ?? '-receiptDate').startsWith('-')
  const key = (params.sort ?? '-receiptDate').replace(/^-/, '')
  return {
    branchId: params.branchId ?? undefined,
    status: params.statuses?.length === 1 ? params.statuses[0].toUpperCase() : undefined,
    search: params.code?.trim() || params.invoiceNo?.trim() || undefined,
    fromDate: params.from || undefined,
    toDate: params.to || undefined,
    sort: `${key === 'code' ? 'code' : 'createdAt'}:${desc ? 'desc' : 'asc'}`,
    page: params.page ?? 1,
    limit: params.pageSize ?? 20,
  }
}
