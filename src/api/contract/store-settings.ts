import { z } from 'zod'
import { customerRequiredFieldsSchema, NO_REQUIRED_CUSTOMER_FIELDS } from './customer-required-fields'

/**
 * Thiết lập cửa hàng (KiotViet: Thiết lập → Hàng hóa).
 * trackLotsEnabled = "Quản lý tồn kho theo Lô, hạn sử dụng": tắt thì form hàng hóa ẩn tùy chọn
 * theo lô, hàng tạo mới không theo lô. Hàng đã theo lô giữ nguyên; THUỐC luôn theo lô (GPP).
 */
export const storeSettingsSchema = z.object({
  trackLotsEnabled: z.boolean(),
  /** "Quản lý chi phí nhập hàng" (Thiết lập → Mua hàng). Tắt → ẩn mọi chi phí nhập, server bỏ qua expenses. */
  purchaseExpenseEnabled: z.boolean().default(false),
  /** "Quản lý khách hàng theo chi nhánh" (Thiết lập → Khách hàng). Bật → mỗi chi nhánh chỉ làm việc với KH của mình. */
  customerByBranch: z.boolean().default(false),
  /** "Thiết lập thông tin bắt buộc" của KH — Tên luôn bắt buộc nên không có ở đây. */
  customerRequiredFields: customerRequiredFieldsSchema.default(NO_REQUIRED_CUSTOMER_FIELDS),
})
export type StoreSettings = z.infer<typeof storeSettingsSchema>

/** Không dùng .partial() của schema đọc: default(false) sẽ bị áp lại khi cập nhật một trường. */
export const updateStoreSettingsSchema = z.object({
  trackLotsEnabled: z.boolean(),
  purchaseExpenseEnabled: z.boolean(),
  customerByBranch: z.boolean(),
  /** Gửi nguyên object (không gộp từng trường). */
  customerRequiredFields: customerRequiredFieldsSchema,
}).partial()
export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>
