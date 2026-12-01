import { z } from 'zod'
import { idSchema } from './common'

/**
 * Liên kết tài khoản CSDL Dược theo chi nhánh (spec 2026-10-12).
 * Mật khẩu chỉ đi MỘT CHIỀU form → backend. Không DTO nào trả mật khẩu/token.
 * Loại kết nối chỉ `retail` / `chain` (bản bán buôn đã bỏ, BE từ chối).
 */

export const dqgConnectionTypeSchema = z.enum(['retail', 'chain'])
export type DqgConnectionType = z.infer<typeof dqgConnectionTypeSchema>

export const DQG_CONNECTION_TYPE_LABELS: Record<DqgConnectionType, string> = {
  retail: 'Dành cho cơ sở bán lẻ',
  chain: 'Dành cho chuỗi nhà thuốc',
}

/** Suy ra ở server, không lưu. Ứng với các tab của KiotViet. */
export const dqgConnectionStatusSchema = z.enum([
  'not_connected', 'needs_mapping', 'sync_error', 'connected',
])
export type DqgConnectionStatus = z.infer<typeof dqgConnectionStatusSchema>

export const DQG_CONNECTION_STATUS_LABELS: Record<DqgConnectionStatus, string> = {
  not_connected: 'Chưa kết nối',
  needs_mapping: 'Chưa liên kết thuốc',
  sync_error: 'Đồng bộ lỗi',
  connected: 'Đã kết nối',
}

/** Mã lỗi khi gửi chứng từ của chi nhánh chưa kết nối (hoặc chuỗi thiếu mã). */
export const DQG_ERROR_BRANCH_NOT_CONNECTED = 'BRANCH_NOT_CONNECTED'

export const dqgBranchConnectionSchema = z.object({
  branchId: idSchema,
  branchName: z.string(),
  status: dqgConnectionStatusSchema,
  connectionType: dqgConnectionTypeSchema.nullish(),
  /** MST che bớt. Chuỗi → MST của tài khoản chuỗi. */
  usernameMasked: z.string().nullish(),
  /** Tuỳ chọn, chỉ lưu tham khảo (không gửi lên phiếu liên thông). */
  storeId: z.string().nullish(),
  /** Số GCN của chi nhánh (`practice_license_code`) — bắt buộc với cả retail và chain. */
  practiceLicenseCode: z.string().nullish(),
  connectedAt: z.string().nullish(),
  /** Lý do lỗi nguyên văn của lần đăng nhập / tồn đầu / phiếu gần nhất (BE); không lỗi → rỗng. */
  lastError: z.string().nullish(),
  /** Số giao dịch `rejected`/`error` của chi nhánh. */
  errorCount: z.number().int().nonnegative(),
  /** Số lô tồn đầu sẽ khai nếu kết nối ngay (0 = kho trống hoặc đã từng gửi tồn đầu). */
  openingLotCount: z.number().int().nonnegative().optional(),
})
export type DqgBranchConnection = z.infer<typeof dqgBranchConnectionSchema>

export const dqgChainAccountSchema = z.object({
  usernameMasked: z.string(),
  connectedAt: z.string(),
  branchCount: z.number().int().nonnegative(),
  /** `LOGIN_FAILED` = đăng nhập lỗi, việc gửi phiếu của các chi nhánh dùng tài khoản này tạm dừng. */
  status: z.enum(['ACTIVE', 'LOGIN_FAILED']).nullish(),
  lastLoginError: z.string().nullish(),
})
export type DqgChainAccount = z.infer<typeof dqgChainAccountSchema>

export const dqgConnectionListSchema = z.object({
  items: z.array(dqgBranchConnectionSchema),
  chainAccount: dqgChainAccountSchema.nullish(),
  unmappedDrugCount: z.number().int().nonnegative(),
  /** Chỉ Quản trị toàn hệ thống (SUPER_ADMIN) được nhập tài khoản chuỗi, kết nối, sửa, huỷ kết nối. */
  canManage: z.boolean().nullish().transform((v) => v ?? false),
})
export type DqgConnectionList = z.infer<typeof dqgConnectionListSchema>

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} tối đa ${max} ký tự`).optional()

/**
 * Body kết nối / sửa thiết lập. Tài khoản đăng nhập là của chuỗi (nhập ở Cài đặt),
 * BE từ chối username/password ở body này.
 */
export const connectDqgBranchSchema = z
  .object({
    connectionType: dqgConnectionTypeSchema,
    storeId: optionalText(50, 'Mã chi nhánh'),
    practiceLicenseCode: optionalText(50, 'Số GCN'),
    pushOpeningBalance: z.boolean(),
  })
  .superRefine((v, ctx) => {
    // Sandbox đòi `practice_license_code` trên mọi phiếu, cả retail lẫn chain.
    if (!v.practiceLicenseCode) {
      ctx.addIssue({
        code: 'custom',
        path: ['practiceLicenseCode'],
        message: 'Nhập số GCN đủ điều kiện kinh doanh dược của chi nhánh',
      })
    }
  })
export type ConnectDqgBranchInput = z.infer<typeof connectDqgBranchSchema>

export const dqgConnectResultSchema = z.object({
  connection: dqgBranchConnectionSchema,
  /** Chứng từ `not_sent` chuyển sang `skipped` lúc kết nối. */
  skippedCount: z.number().int().nonnegative(),
  openingBalance: z
    .object({ txId: idSchema, lineCount: z.number().int().nonnegative() })
    .nullish(),
  /**
   * Chi nhánh đã từng gửi phiếu tồn đầu kỳ (kết nối lại sau khi huỷ) → KHÔNG đẩy
   * lần hai: DQG không có API xoá, đẩy lại là nhân đôi tồn.
   */
  openingBalanceAlreadySent: z.boolean(),
  /** Kho chi nhánh trống lúc kết nối: BE không tạo phiếu tồn đầu. */
  openingBalanceSkippedEmpty: z.boolean().optional(),
  unmappedDrugCount: z.number().int().nonnegative(),
})
export type DqgConnectResult = z.infer<typeof dqgConnectResultSchema>

export const updateDqgChainAccountSchema = z.object({
  username: z.string().trim().min(1, 'Nhập tên đăng nhập (mã số thuế)').max(100, 'Tên đăng nhập tối đa 100 ký tự'),
  password: z.string().min(1, 'Nhập mật khẩu').max(200, 'Mật khẩu tối đa 200 ký tự'),
})
export type UpdateDqgChainAccountInput = z.infer<typeof updateDqgChainAccountSchema>

/** Mã lỗi BE (1627): còn phiếu đang gửi / chờ kết quả, chặn đổi sang tài khoản khác. */
export const DQG_ERROR_CHAIN_ACCOUNT_IN_FLIGHT = 'DQG_CHAIN_ACCOUNT_IN_FLIGHT'
/** Mã lỗi BE (1628): chuỗi chưa có tài khoản CSDL Dược, chưa kết nối chi nhánh được. */
export const DQG_ERROR_CHAIN_ACCOUNT_MISSING = 'DQG_CHAIN_ACCOUNT_MISSING'

/**
 * Che tên đăng nhập đúng như BE (`maskUsername`): giữ 2 ký tự đầu + 2 ký tự cuối, giữa là `*`;
 * từ 4 ký tự trở xuống che hết. Dùng để so xem tên nhập có khớp tài khoản đang lưu không.
 */
export function maskDqgUsername(username: string): string {
  if (username.length <= 4) return '*'.repeat(username.length)
  return `${username.slice(0, 2)}${'*'.repeat(username.length - 4)}${username.slice(-2)}`
}
