import type { CreateGoodsReceiptInput } from '@/api/contract'
import type { GoodsReceiptsParams } from '@/api/hooks/use-goods-receipts'
import { BE_NO_EXPIRY, DEFAULT_LOT_MFG, DEFAULT_LOT_NUMBER } from '@/lib/default-lot'
import { vnLocalInputToIso } from '@/lib/vn-time'
import { beExpenseCode } from './be-goods-receipt-line-adapter'

/**
 * Phiếu nhập FE → payload BE (ghi) + query danh sách. BE `forbidNonWhitelisted` (400): CHỈ gửi trường trong DTO.
 * Đợt 4: gửi thêm receiverId, paymentMethod, discountPercent (| discountAmount), expenses[], item unitDiscount + note.
 * PUT không có branchId. Chi phí cần đủ code/name/kind (bản chụp từ danh mục mock).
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
  /** BE bắt buộc ngày sản xuất cho mọi dòng (hàng không theo lô gửi ngày canh gác). */
  manufacturingDate: string
  expiryDate: string
  unitDiscount: number
  note?: string
}

export interface BeReceiptExpensePayload {
  code: string
  name: string
  kind: 'SUPPLIER' | 'OTHER'
  valueType: 'VND' | 'PCT'
  value: number
}

export interface BeReceiptPayload {
  branchId?: string
  supplierId: string
  receivedAt?: string
  supplierInvoiceNo?: string
  supplierInvoiceDate?: string
  receiverId?: string
  paymentMethod: 'CASH' | 'BANK_TRANSFER'
  /** Chiết khấu %: gửi MỘT trong discountPercent / discountAmount (kèm cả hai → 400). */
  discountPercent?: number
  discountAmount?: number
  expenses: BeReceiptExpensePayload[]
  vatAmount: number
  paidAmount: number
  note?: string
  items: BeReceiptItemPayload[]
}

const requireInt = (value: number, label: string) => {
  if (!Number.isInteger(value)) throw new Error(`${label} phải là số nguyên (BE không nhận số thập phân)`)
  return value
}

/** Ngày FE (YYYY-MM-DD / datetime-local = giờ VN, hoặc ISO có múi) → ISO UTC cho `receivedAt`; không đọc được → bỏ (BE lấy lúc xác nhận). */
function toIsoDate(value: string): string | undefined {
  return vnLocalInputToIso(value) || undefined
}

const dateOnly = (value: string) => value.slice(0, 10)

function toBeItems(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptItemPayload[] {
  const itemNotes = input.itemNotes ?? {}
  return input.lines.map((line, i) => {
    const row = `Dòng ${i + 1}`
    const productUnitId = ctx.resolveProductUnitId(line.drugId, line.unitId)
    if (!productUnitId) throw new Error(`${row}: không xác định được đơn vị tính của thuốc`)
    const unitDiscount = requireInt(line.discount ?? 0, `${row}: giảm giá`)
    if (unitDiscount > line.unitCost) throw new Error(`${row}: giảm giá không được vượt giá nhập`)
    const item: BeReceiptItemPayload = {
      productId: line.drugId,
      productUnitId,
      quantity: requireInt(line.qty, `${row}: số lượng`),
      importPrice: requireInt(line.unitCost, `${row}: giá nhập`),
      unitDiscount,
      // Hàng không theo lô: lô giả + NSX 2000-01-01 + hạn 2999-12-31 (R5; BE bắt buộc cả ba).
      batchNumber: DEFAULT_LOT_NUMBER,
      manufacturingDate: DEFAULT_LOT_MFG,
      expiryDate: BE_NO_EXPIRY,
    }
    if (line.lotNumber.trim()) {
      if (!line.expDate) throw new Error(`${row}: thiếu hạn dùng của lô`)
      item.batchNumber = line.lotNumber.trim()
      item.expiryDate = dateOnly(line.expDate)
      if (!line.mfgDate) throw new Error(`${row}: thiếu ngày sản xuất của lô`)
      item.manufacturingDate = dateOnly(line.mfgDate)
    }
    const note = itemNotes[line.drugId]?.trim()
    if (note) item.note = note
    return item
  })
}

function toBeExpenses(input: CreateGoodsReceiptInput): BeReceiptExpensePayload[] {
  return (input.expenses ?? []).map((e, i) => {
    if (!e.code || !e.name || !e.kind) throw new Error(`Chi phí nhập ${i + 1}: thiếu mã/tên/loại chi phí`)
    return {
      code: e.code, name: e.name, kind: e.kind === 'supplier' ? 'SUPPLIER' : 'OTHER',
      valueType: e.valueType === 'pct' ? 'PCT' : 'VND', value: e.valueType === 'pct' ? e.value : requireInt(e.value, `Chi phí "${e.name}"`),
    }
  })
}

function toBeBody(input: CreateGoodsReceiptInput, ctx: BeReceiptPayloadContext): BeReceiptPayload {
  const pct = input.discountType === 'pct'
  const body: BeReceiptPayload = {
    supplierId: input.supplierId,
    paymentMethod: input.payMethod === 'transfer' ? 'BANK_TRANSFER' : 'CASH',
    expenses: toBeExpenses(input),
    vatAmount: requireInt(input.vatAmount ?? 0, 'VAT'),
    // "Tiền trả NCC" ↔ paidAmount (R6).
    paidAmount: requireInt(input.payNow ?? 0, 'Tiền trả NCC'),
    items: toBeItems(input, ctx),
  }
  if (pct) body.discountPercent = input.discountValue ?? 0
  else body.discountAmount = requireInt(input.discountValue ?? 0, 'Giảm giá phiếu')
  if (input.receiverId) body.receiverId = input.receiverId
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
  const csv = (xs?: string[]) => (xs?.length ? xs.join(',') : undefined)
  const text = (v?: string) => v?.trim() || undefined
  return {
    branchId: params.branchId ?? undefined,
    statuses: csv(params.statuses?.map((s) => s.toUpperCase())),
    createdByIds: csv(params.createdBy),
    receiverIds: csv(params.receiverIds),
    search: text(params.code),
    invoiceNo: text(params.invoiceNo),
    // FE lọc theo Ngày nhập (`receiptDate`) → BE `receivedAt` (chưa nhập thì ngày lập).
    fromDate: params.from || undefined,
    toDate: params.to || undefined,
    dateBy: params.from || params.to ? 'receivedAt' : undefined,
    // Chi phí: panel BE dùng id `be-exp-<mã>` → mã trong bản chụp.
    expenseCodes: csv(params.expenseTypeIds?.map(beExpenseCode)),
    productQ: text(params.productQ),
    supplierQ: text(params.supplierQ),
    lotQ: text(params.lotQ),
    noteQ: text(params.noteQ),
    itemNoteQ: text(params.itemNoteQ),
    sort: `${key === 'code' ? 'code' : 'createdAt'}:${desc ? 'desc' : 'asc'}`,
    page: params.page ?? 1,
    limit: params.pageSize ?? 20,
  }
}
