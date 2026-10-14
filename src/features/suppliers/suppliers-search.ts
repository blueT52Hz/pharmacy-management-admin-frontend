import { z } from 'zod'
import { DATE_PRESETS } from '@/lib/date-presets'

/** Bộ lọc danh sách NCC trên URL. Không có = mặc định KiotViet (Đang hoạt động, Toàn thời gian). */
export const suppliersSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  /** Tìm nâng cao "Theo ghi chú". */
  note: z.string().optional().catch(undefined),
  groupId: z.string().optional().catch(undefined),
  /** Không có = Đang hoạt động. */
  status: z.enum(['inactive', 'all']).optional().catch(undefined),
  purchaseMin: z.number().nonnegative().optional().catch(undefined),
  purchaseMax: z.number().nonnegative().optional().catch(undefined),
  debtMin: z.number().nonnegative().optional().catch(undefined),
  debtMax: z.number().nonnegative().optional().catch(undefined),
  /** Khoảng tính Tổng mua; không có period/from/to = Toàn thời gian. */
  period: z.enum(DATE_PRESETS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  /** 'code' | 'name' | 'totalPurchase' (tiền tố '-' giảm dần); không có = mới tạo trước. */
  sort: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
})
export type SuppliersSearch = z.infer<typeof suppliersSearchSchema>
