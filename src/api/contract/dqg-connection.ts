import { z } from 'zod'
import { idSchema } from './common'

/**
 * Liên kết tài khoản CSDL Dược theo chi nhánh (spec 2026-10-12).
 * Mật khẩu chỉ đi MỘT CHIỀU form → backend. Không DTO nào trả mật khẩu/token,
 * trừ `demoAccounts` (tài khoản sandbox MẪU, chỉ ở chế độ mô phỏng).
 */

export const dqgConnectionTypeSchema = z.enum(['retail', 'wholesale', 'chain'])
export type DqgConnectionType = z.infer<typeof dqgConnectionTypeSchema>

export const DQG_CONNECTION_TYPE_LABELS: Record<DqgConnectionType, string> = {
  retail: 'Dành cho cơ sở bán lẻ',
  wholesale: 'Dành cho cơ sở bán buôn, phân phối thuốc',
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
  connectionType: dqgConnectionTypeSchema.optional(),
  /** MST che bớt. Chuỗi → MST của tài khoản cơ sở chính. */
  usernameMasked: z.string().optional(),
  /** Chỉ chuỗi: `store_id` (tr.35) và `practice_license_code` (tr.24/30/36). */
  storeId: z.string().optional(),
  practiceLicenseCode: z.string().optional(),
  connectedAt: z.string().optional(),
  /** Số giao dịch `rejected`/`error` của chi nhánh. */
  errorCount: z.number().int().nonnegative(),
})
export type DqgBranchConnection = z.infer<typeof dqgBranchConnectionSchema>

export const dqgChainAccountSchema = z.object({
  usernameMasked: z.string(),
  connectedAt: z.string(),
  branchCount: z.number().int().nonnegative(),
})
export type DqgChainAccount = z.infer<typeof dqgChainAccountSchema>

export const dqgDemoAccountSchema = z.object({
  username: z.string(),
  password: z.string(),
  label: z.string(),
})
export type DqgDemoAccount = z.infer<typeof dqgDemoAccountSchema>

export const dqgConnectionListSchema = z.object({
  items: z.array(dqgBranchConnectionSchema),
  chainAccount: dqgChainAccountSchema.optional(),
  unmappedDrugCount: z.number().int().nonnegative(),
  /** CHỈ chế độ simulated. Backend thật không có field này. */
  demoAccounts: z.array(dqgDemoAccountSchema).optional(),
})
export type DqgConnectionList = z.infer<typeof dqgConnectionListSchema>

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} tối đa ${max} ký tự`).optional()

/**
 * Body kết nối / sửa thiết lập. Việc username/password có bắt buộc hay không
 * phụ thuộc trạng thái server (đã có tài khoản chính chưa, đang sửa hay mới)
 * nên handler kiểm; form tự thêm refine riêng (dqg-connect-dialog).
 */
export const connectDqgBranchSchema = z
  .object({
    connectionType: dqgConnectionTypeSchema,
    username: optionalText(200, 'Tên đăng nhập'),
    password: z.string().max(200, 'Mật khẩu tối đa 200 ký tự').optional(),
    storeId: optionalText(50, 'Mã chi nhánh'),
    practiceLicenseCode: optionalText(50, 'Số GCN'),
    pushOpeningBalance: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.connectionType !== 'chain') return
    if (!v.storeId) {
      ctx.addIssue({ code: 'custom', path: ['storeId'], message: 'Nhập mã chi nhánh trên CSDL Dược' })
    }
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
    .object({ txId: idSchema, lineCount: z.number().int().positive() })
    .optional(),
  /**
   * Chi nhánh đã từng gửi phiếu tồn đầu kỳ (kết nối lại sau khi huỷ) → KHÔNG đẩy
   * lần hai: DQG không có API xoá, đẩy lại là nhân đôi tồn.
   */
  openingBalanceAlreadySent: z.boolean(),
  unmappedDrugCount: z.number().int().nonnegative(),
})
export type DqgConnectResult = z.infer<typeof dqgConnectResultSchema>

export const updateDqgChainPasswordSchema = z.object({
  password: z.string().min(1, 'Nhập mật khẩu mới').max(200, 'Mật khẩu tối đa 200 ký tự'),
})
export type UpdateDqgChainPasswordInput = z.infer<typeof updateDqgChainPasswordSchema>
