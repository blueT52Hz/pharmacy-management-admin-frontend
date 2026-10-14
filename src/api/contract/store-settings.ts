import { z } from 'zod'

/**
 * Thiết lập cửa hàng (KiotViet: Thiết lập → Hàng hóa).
 * trackLotsEnabled = "Quản lý tồn kho theo Lô, hạn sử dụng": tắt thì form hàng hóa ẩn tùy chọn
 * theo lô, hàng tạo mới không theo lô. Hàng đã theo lô giữ nguyên; THUỐC luôn theo lô (GPP).
 */
export const storeSettingsSchema = z.object({
  trackLotsEnabled: z.boolean(),
  /** "Quản lý chi phí nhập hàng" (Thiết lập → Mua hàng). Tắt → ẩn mọi chi phí nhập, server bỏ qua expenses. */
  purchaseExpenseEnabled: z.boolean().default(false),
})
export type StoreSettings = z.infer<typeof storeSettingsSchema>

export const updateStoreSettingsSchema = storeSettingsSchema.partial()
export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>
