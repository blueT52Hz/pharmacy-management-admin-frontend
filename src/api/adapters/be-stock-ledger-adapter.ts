import { z } from 'zod'

/**
 * Sổ kho gom theo phiếu BE (`GET /stock/movements/documents` và `/documents/detail`). Số parse `z.coerce.number()`,
 * trường nullable BE dùng `nullish()` rồi đổi về `null` để view model chỉ có một kiểu "không có". Giữ gọn: BE chỉnh
 * contract thì chỉ sửa file này + `stock-ledger-document.ts` (nhãn/enum).
 */
const num = z.coerce.number()
const orNull = <T extends z.ZodType>(t: T) =>
  t.nullish().transform((v) => v ?? null)

const documentRefSchema = z.object({
  refType: z.string(),
  refId: z.string(),
  code: orNull(z.string()),
  label: z.string(),
  /** Màn mở chứng từ gốc. Chuỗi tự do: giá trị lạ (BE thêm màn mới) được `LedgerDocCell` coi là không có link. */
  screen: orNull(z.string()),
  /** YYYY-MM-DD giờ VN — ngày lọc danh sách ở màn đích. */
  date: orNull(z.string()),
  /** Phiếu đã huỷ (BE mới; thiếu = chưa huỷ). */
  cancelled: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  /** Thời điểm huỷ (ISO); null khi chưa huỷ hoặc BE chưa trả. */
  cancelledAt: orNull(z.string()),
})

export const beLedgerDocumentRowSchema = z.object({
  key: z.string(),
  at: z.string(),
  type: z.string(),
  typeLabel: z.string(),
  document: documentRefSchema,
  branch: z.object({
    id: z.string(),
    code: orNull(z.string()),
    name: z.string(),
  }),
  itemCount: num,
  /** Tổng SL CÓ DẤU (đơn vị gốc). */
  totalQuantity: num,
  /** Σ SL × giá vốn; null = không có giá vốn / người xem không được thấy. */
  totalValue: orNull(num),
  createdBy: orNull(z.object({ id: z.string(), fullName: z.string() })),
  /** null = chi nhánh chưa liên thông / chưa có lượt gửi. */
  dqg: orNull(z.object({ status: z.string(), sent: num, total: num })),
})
export type LedgerDocumentRow = z.infer<typeof beLedgerDocumentRowSchema>

export const beLedgerDocumentsPageSchema = z.object({
  items: z.array(beLedgerDocumentRowSchema),
  nextCursor: orNull(z.string()),
})

const detailLineSchema = z.object({
  id: z.string(),
  at: orNull(z.string()),
  product: z.object({
    id: z.string(),
    code: z.string(),
    name: z.string(),
    type: z.string(),
  }),
  batch: z.object({
    id: z.string(),
    batchNumber: z.string(),
    expiryDate: orNull(z.string()),
  }),
  /** Có dấu; dòng kiểm kho khớp = 0. */
  quantity: num,
  balanceAfter: num,
  unitCost: orNull(num),
  /** Chỉ phiếu kiểm kho. */
  systemQuantity: orNull(num),
  actualQuantity: orNull(num),
  /** Bút toán đảo do huỷ phiếu (BE mới; thiếu = false). */
  isReversal: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  /** null = chi nhánh chưa kết nối CSDL Dược. */
  dqgLine: orNull(
    z.object({
      sent: z.boolean(),
      reason: orNull(z.string()),
      reasonText: orNull(z.string()),
      /** SENT = theo phiếu đã gửi lên CSDL; CURRENT = dự kiến theo dữ liệu hiện tại (chưa gửi); SKIPPED = phiếu không có dòng hợp lệ, chưa từng gửi. */
      basis: orNull(z.string()),
      /** Trạng thái của chính lượt gửi chứa dòng này (BE mới; thiếu = null → dùng trạng thái gộp của phiếu). */
      slotStatus: orNull(z.string()),
    })
  ),
})
export type LedgerDetailLine = z.infer<typeof detailLineSchema>

export const beLedgerDocumentDetailSchema = z.object({
  document: beLedgerDocumentRowSchema,
  lines: z.array(detailLineSchema),
})
export type LedgerDocumentDetail = z.infer<typeof beLedgerDocumentDetailSchema>
