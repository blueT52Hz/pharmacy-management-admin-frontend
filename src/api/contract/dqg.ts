import { z } from 'zod'
import { idSchema } from './common'

/**
 * Liên thông CSDL Dược Quốc gia (QĐ 522, đặc tả API v1.1).
 * Map field với API gốc: docs/dqg-field-mapping.md.
 *
 * Adapter thật nằm ở BACKEND. Frontend chỉ gọi /api/integrations/dqg/*, không
 * bao giờ gọi trực tiếp csdlduoc.com.vn và không giữ credential nào.
 */

/** Chế độ adapter, do env BACKEND quyết định. Frontend chỉ đọc để hiện badge. */
export const dqgModeSchema = z.enum(['disabled', 'simulated', 'live'])
export type DqgMode = z.infer<typeof dqgModeSchema>

export const DQG_MODE_LABELS: Record<DqgMode, string> = {
  disabled: 'Đã tắt',
  simulated: 'Mô phỏng',
  live: 'Kết nối thật',
}

/**
 * Trạng thái giao dịch. Các giá trị `accepted`/`processing`/`completed`/
 * `error`/`rejected` lấy NGUYÊN VĂN từ spec v1.1 tr.41 (mục 6.2). `not_sent` và
 * `skipped` là trạng thái nội bộ của ta, không thuộc spec DQG.
 * `skipped`: chứng từ phát sinh trước khi chi nhánh kết nối — không gửi, không gửi bổ sung.
 */
export const dqgTxStatusSchema = z.enum([
  'not_sent', 'skipped', 'accepted', 'processing', 'completed', 'error', 'rejected',
])
export type DqgTxStatus = z.infer<typeof dqgTxStatusSchema>

/**
 * BE thật: `dqgStatus` = `sent` (đã gửi CSDL Dược) | `not_sent` | null (không có phiếu liên thông); `dqgLocked` = đã gửi
 * → cấm sửa/huỷ. Mock có thể trả thêm trạng thái chi tiết của `dqgTxStatusSchema`. `dqgLocked` là nguồn chính cho UI.
 */
export const dqgLockShape = {
  dqgStatus: dqgTxStatusSchema.or(z.literal('sent')).nullish(),
  dqgLocked: z.boolean().nullish(),
  /** Nhãn gửi: `pending` = phiếu đã lập chờ gửi, `failed` = bị từ chối/lỗi. Chỉ để hiển thị, không đổi logic khoá. */
  dqgSendState: z.enum(['pending', 'failed']).nullish(),
}

/** Schema field khoá liên thông của chứng từ BE (zod), dùng chung các adapter BE → FE. */
export const beDqgLockSchema = {
  dqgStatus: z.string().nullish(),
  dqgLocked: z.boolean().nullish(),
  dqgSendState: z.string().nullish(),
}

/** Chép `dqgStatus`/`dqgLocked`/`dqgSendState` từ chứng từ BE sang view FE (thiếu → chưa khoá; giá trị lạ → bỏ). */
export const toFeDqgLock = (raw: {
  dqgStatus?: string | null
  dqgLocked?: boolean | null
  dqgSendState?: string | null
}) => ({
  dqgStatus: (raw.dqgStatus ?? undefined) as z.infer<typeof dqgLockShape.dqgStatus>,
  dqgLocked: raw.dqgLocked ?? false,
  dqgSendState: (raw.dqgSendState === 'pending' || raw.dqgSendState === 'failed'
    ? raw.dqgSendState
    : undefined) as z.infer<typeof dqgLockShape.dqgSendState>,
})

/** Chứng từ đã gửi CSDL Dược (BE `dqgLocked`) → khoá sửa/huỷ. */
export const isDqgLocked = (d: { dqgLocked?: boolean | null } | null | undefined): boolean => d?.dqgLocked === true

export const DQG_LOCKED_TOOLTIP =
  'Chứng từ đã gửi CSDL Dược, không sửa/huỷ được. Nếu sai, huỷ phiếu trên cổng CSDL Dược hoặc lập chứng từ điều chỉnh.'

export const DQG_TX_STATUS_LABELS: Record<DqgTxStatus, string> = {
  not_sent: 'Chưa gửi',
  skipped: 'Ngoài phạm vi liên thông',
  accepted: 'Đã tiếp nhận',
  processing: 'Đang xử lý',
  completed: 'Hoàn tất',
  error: 'Lỗi hệ thống',
  rejected: 'Bị từ chối',
}

/** Loại chứng từ nội bộ. Ứng với stock-in / stock-out / stock-taking của spec. */
export const dqgDocTypeSchema = z.enum(['stock_in', 'stock_out', 'stock_taking'])
export type DqgDocType = z.infer<typeof dqgDocTypeSchema>

export const DQG_DOC_TYPE_LABELS: Record<DqgDocType, string> = {
  stock_in: 'Phiếu nhập kho',
  stock_out: 'Phiếu xuất kho',
  stock_taking: 'Phiếu kiểm kê',
}

/** Mã lỗi khi gửi chứng từ còn thuốc/đơn vị chưa ghép mã quốc gia. */
export const DQG_ERROR_UNMAPPED_DRUGS = 'UNMAPPED_DRUGS'

/** Chi tiết kèm lỗi UNMAPPED_DRUGS: chỉ rõ thuốc nào, thiếu mã thuốc hay mã đơn vị. */
export const dqgUnmappedItemSchema = z.object({
  drugId: idSchema,
  drugName: z.string(),
  missing: z.enum(['drug', 'unit']),
  /** Có khi missing = 'unit'. */
  unitName: z.string().optional(),
})
export type DqgUnmappedItem = z.infer<typeof dqgUnmappedItemSchema>

/** Một bản ghi trong hàng đợi liên thông. */
export const dqgTransactionSchema = z.object({
  id: idSchema,
  docType: dqgDocTypeSchema,
  /** Mã chứng từ nội bộ, ví dụ PN20261002-001. */
  docCode: z.string().min(1),
  docId: idSchema,
  branchId: idSchema,
  status: dqgTxStatusSchema,
  /** Mã giao dịch do DQG trả về (`transaction_id`). Rỗng khi chưa gửi. */
  transactionId: z.string().nullish(),
  sentAt: z.string().nullish(),
  lastCheckedAt: z.string().nullish(),
  /** BE không đếm số lần tra (luôn 0): UI không hiển thị, chỉ mock dùng. */
  checkCount: z.number().int().nonnegative().default(0),
  /** Lý do từ chối / lỗi nguyên văn từ DQG (`messages` của API trạng thái), nếu có. */
  messages: z.array(z.string()).nullish().transform((v) => v ?? []),
  /** Cảnh báo kèm phiếu (không chặn gửi). */
  warnings: z.array(z.string()).nullish().transform((v) => v ?? []),
  branchName: z.string().nullish(),
  /** BE trả sẵn nơi mở chứng từ gốc; null = không có màn (vd. phiếu tồn đầu). `nullish` để mock cũ vẫn parse được. */
  docLink: z
    .object({
      screen: z.enum([
        'sales_order', 'goods_receipt', 'purchase_return', 'stock_count', 'disposal', 'internal_use', 'stock_transfer',
      ]),
      id: idSchema,
      /** Mã thật của chứng từ (không hậu tố -NHAN/-NH). */
      code: z.string(),
      /** YYYY-MM-DD giờ VN: ngày mà danh sách của màn đó lọc theo. */
      date: z.string(),
    })
    .nullish(),
  /** Ảnh chụp payload đã gửi — chỉ vai trò toàn chuỗi xem được; vai khác không có field này. */
  payloadSnapshot: z.unknown().optional(),
})
export type DqgTransaction = z.infer<typeof dqgTransactionSchema>

/** Thuốc trong danh mục quốc gia (phản chiếu một phần GET /master/drugs, spec tr.18-19). */
export const dqgNationalDrugSchema = z.object({
  /** `id` — mã định danh thuốc của DQG. */
  nationalDrugId: z.string(),
  name: z.string(),
  /** `registration_number`. */
  registrationNumber: z.string(),
  /** `active_pharmaceutical_ingredient`. */
  activeIngredient: z.string(),
  strength: z.string(),
  /** `manufacturer.name`. Cần để phân biệt hai bản ghi trùng tên. */
  manufacturerName: z.string().optional(),
  /** Quy cách đóng gói (vd "Hộp 10 vỉ x 10 viên"). */
  packaging: z.string().optional(),
  /** Tên đơn vị tính cơ bản — để ghép đơn vị gốc theo tên khi tạo thuốc. */
  unitName: z.string().optional(),
  /** Nước sản xuất — hiện ở cột "Nước SX" màn /drug-catalog. */
  countryOfOrigin: z.string().optional(),
})
export type DqgNationalDrug= z.infer<typeof dqgNationalDrugSchema>

/** Cấp độ HDSD của thuốc trong danh mục: đã trích trường > đã gắn HDSD > chưa có. */
export const leafletLevelSchema = z.enum(['EXTRACTED', 'ATTACHED', 'NONE'])
export type LeafletLevel = z.infer<typeof leafletLevelSchema>

/** Dòng màn tra cứu danh mục Dược quốc gia: linkedDrugId = hàng của ta đã gắn mã này. */
export const nationalDrugRowSchema = dqgNationalDrugSchema.extend({
  linkedDrugId: z.string().optional(),
  /** Nguồn thuốc trong danh mục của BE (`GET /drug`): 'MANUAL' = thuốc tự thêm, hiện nhãn "Tự thêm". */
  source: z.enum(['DQG', 'MANUAL']).optional(),
  /** Id thuốc của BE (uuid) - dùng cho Sửa / Xoá thuốc tự thêm. Chế độ mock không có. */
  drugId: z.string().optional(),
  /** Loại kiểm soát đặc biệt 0..6 (BE `GET /drug`); mock không có. */
  specialControlType: z.number().int().min(0).max(6).optional(),
  /** Cấp độ HDSD (cột "HDSD"); mock/BE cũ không trả thì coi như chưa có. */
  leafletLevel: leafletLevelSchema.optional(),
})
export type NationalDrugRow = z.infer<typeof nationalDrugRowSchema>

/** Đơn vị tính quốc gia (GET /master/units, spec tr.10). */
export const dqgNationalUnitSchema = z.object({
  nationalUnitId: z.string(),
  name: z.string(),
})
export type DqgNationalUnit = z.infer<typeof dqgNationalUnitSchema>

/** Trạng thái ghép mã của một thuốc. */
export const dqgMappingRowSchema = z.object({
  drugId: idSchema,
  drugCode: z.string(),
  drugName: z.string(),
  genericName: z.string().nullish().transform((v) => v ?? ''),
  strength: z.string().nullish().transform((v) => v ?? ''),
  registrationNumber: z.string().nullish().transform((v) => v ?? ''),
  nationalDrugId: z.string().nullish(),
  /** Các đơn vị của thuốc và mã quốc gia tương ứng. */
  units: z.array(
    z.object({
      unitId: idSchema,
      unitName: z.string(),
      factor: z.number().int(),
      nationalUnitId: z.string().nullish(),
      /** true = mã đang hiện lấy từ danh mục Đơn vị tính chung (thuốc chưa ghép riêng). BE cũ thiếu → false. */
      inherited: z.boolean().nullish().transform((v) => v ?? false),
    })
  ),
  isFullyMapped: z.boolean(),
  /** Lý do chưa ghép đầy đủ (BE mới; null/thiếu = không rõ hoặc đã ghép). */
  mappingProblem: z
    .enum(['NOT_DQG', 'NO_PACKAGING', 'MISSING_UNIT_CODE', 'UNIT_NOT_IN_PACKAGING'])
    .nullish(),
})
export const DQG_MAPPING_PROBLEM_LABELS = {
  NOT_DQG: 'Chưa chọn thuốc trong danh mục CSDL Dược',
  NO_PACKAGING: 'CSDL Dược chưa có quy cách đóng gói - chưa gửi được, chờ CSDL bổ sung (không cần ghép mã)',
  MISSING_UNIT_CODE: 'Đơn vị cơ bản chưa ghép mã đơn vị quốc gia',
  UNIT_NOT_IN_PACKAGING:
    'Mã đơn vị không thuộc quy cách đóng gói của thuốc - kiểm tra lại hoặc đồng bộ lại danh mục',
} as const
export type DqgMappingRow = z.infer<typeof dqgMappingRowSchema>

/** Gợi ý ghép mã, sinh bằng so khớp chuỗi — KHÔNG dùng AI. */
export const dqgMappingSuggestionSchema = z.object({
  nationalDrugId: z.string(),
  nationalName: z.string(),
  nationalRegistrationNumber: z.string().nullish().transform((v) => v ?? ''),
  nationalManufacturer: z.string().nullish(),
  /** 0..1. Khớp số đăng ký cho điểm cao nhất. */
  score: z.number().min(0).max(1),
  /** Vì sao gợi ý, hiện cho người dùng. */
  matchedOn: z.string(),
})
export type DqgMappingSuggestion = z.infer<typeof dqgMappingSuggestionSchema>

export const saveMappingSchema = z.object({
  drugId: idSchema,
  nationalDrugId: z.string().min(1, 'Thiếu mã thuốc quốc gia'),
  units: z.array(
    z.object({
      unitId: idSchema,
      nationalUnitId: z.string().min(1, 'Thiếu mã đơn vị quốc gia'),
    })
  ),
})
export type SaveMappingInput = z.infer<typeof saveMappingSchema>

export const dqgStatusSummarySchema = z.object({
  mode: dqgModeSchema,
  unmappedDrugCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
  rejectedCount: z.number().int().nonnegative(),
  masterDataSyncedAt: z.string().nullish(),
})
export type DqgStatusSummary = z.infer<typeof dqgStatusSummarySchema>

/**
 * Kết quả nút "Đồng bộ danh mục": BE tạo run nền và trả `runId` (theo dõi ở màn Đồng bộ CSDL Dược), hoặc trả số liệu
 * ngay khi đã xong (mock).
 */
export const dqgSyncResultSchema = z.object({
  runId: z.string().nullish(),
  syncedAt: z.string().nullish(),
  drugCount: z.number().int().nonnegative().nullish(),
  unitCount: z.number().int().nonnegative().nullish(),
})
export type DqgSyncResult = z.infer<typeof dqgSyncResultSchema>

/** Phiếu bị bỏ qua khi gửi hàng loạt kèm lý do (vd "cần gửi PN... trước"). */
export const dqgSkippedItemSchema = z.object({
  id: idSchema,
  docCode: z.string(),
  reason: z.string(),
})
export type DqgSkippedItem = z.infer<typeof dqgSkippedItemSchema>

/** Kết quả `POST /transactions/send` (gửi đã chọn / gửi tất cả). `results`: kết quả từng phiếu, UI không dùng chi tiết. */
export const dqgSendResultSchema = z.object({
  sent: z.number().int().nonnegative(),
  skipped: z.array(dqgSkippedItemSchema).nullish().transform((v) => v ?? []),
  results: z.array(z.unknown()).nullish().transform((v) => v ?? []),
})
export type DqgSendResult = z.infer<typeof dqgSendResultSchema>

/** Kết quả `POST /transactions/check` (kiểm tra tất cả phiếu đang chờ). */
export const dqgCheckResultSchema = z.object({
  checked: z.number().int().nonnegative(),
  results: z.array(z.unknown()).nullish().transform((v) => v ?? []),
})
export type DqgCheckResult = z.infer<typeof dqgCheckResultSchema>

/** Body gửi/kiểm tra hàng loạt: `ids` hoặc `branchId` (không có `ids` = toàn bộ trong phạm vi). */
export interface DqgBatchInput {
  ids?: string[]
  branchId?: string
}
