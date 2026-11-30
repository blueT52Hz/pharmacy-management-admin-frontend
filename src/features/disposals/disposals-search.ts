import { z } from 'zod'
import { disposalStatusSchema, type DisposalStatus } from '@/api/contract'
import { DATE_PRESETS } from '@/lib/date-presets'

/** Bộ lọc danh sách phiếu xuất huỷ trên URL. Có from/to = "Tùy chỉnh". */
export const disposalsSearchSchema = z.object({
  code: z.string().optional().catch(undefined),
  /** Mốc nhanh của ô "Thời gian"; không có = Tháng này (mặc định KiotViet). */
  period: z.enum(DATE_PRESETS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  statuses: z.array(disposalStatusSchema).optional().catch(undefined),
  createdBy: z.array(z.string()).optional().catch(undefined),
  issuerIds: z.array(z.string()).optional().catch(undefined),
  /** Tìm nâng cao (KiotViet ▾): theo mã/tên hàng; theo lô, hạn sử dụng. */
  productQ: z.string().optional().catch(undefined),
  lotQ: z.string().optional().catch(undefined),
  /** 'code' | '-code' | 'disposedAt' | '-disposedAt'; không có = '-disposedAt'. */
  sort: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  /** Mở sẵn panel chi tiết của phiếu này (link ngoài). */
  expand: z.string().optional().catch(undefined),
})
export type DisposalsSearch = z.infer<typeof disposalsSearchSchema>

/** Mặc định như KiotViet: Phiếu tạm + Hoàn thành, ẩn phiếu huỷ. */
export const DEFAULT_DP_STATUSES: DisposalStatus[] = ['draft', 'completed']
