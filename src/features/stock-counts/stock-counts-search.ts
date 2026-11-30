import { z } from 'zod'
import { stockCountStatusSchema, type StockCountStatus } from '@/api/contract'
import { DATE_PRESETS } from '@/lib/date-presets'

/** Bộ lọc danh sách phiếu kiểm kho trên URL. Có from/to = "Tùy chỉnh" (bỏ qua period). */
export const stockCountsSearchSchema = z.object({
  code: z.string().optional().catch(undefined),
  /** Mốc nhanh của ô "Ngày tạo"; không có = Tháng này (mặc định KiotViet). */
  period: z.enum(DATE_PRESETS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  statuses: z.array(stockCountStatusSchema).optional().catch(undefined),
  createdBy: z.array(z.string()).optional().catch(undefined),
  /** Tìm nâng cao: mã/tên hàng, lô/HSD có trong phiếu. */
  product: z.string().optional().catch(undefined),
  lot: z.string().optional().catch(undefined),
  /** 'code' | '-code' | 'countDate' | 'completedAt'…; không có = '-countDate'. */
  sort: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  /** Mở sẵn panel chi tiết của phiếu này (link ngoài). */
  expand: z.string().optional().catch(undefined),
})
export type StockCountsSearch = z.infer<typeof stockCountsSearchSchema>

/** Mặc định như KiotViet: Phiếu tạm + Đã cân bằng kho, ẩn phiếu huỷ. */
export const DEFAULT_STATUSES: StockCountStatus[] = ['draft', 'completed']
