import { z } from 'zod'
import { goodsReceiptStatusSchema, type GoodsReceiptStatus } from '@/api/contract'
import { DATE_PRESETS } from '@/lib/date-presets'

/** Bộ lọc danh sách phiếu nhập trên URL. Có from/to = "Tùy chỉnh". */
export const goodsReceiptsSearchSchema = z.object({
  code: z.string().optional().catch(undefined),
  /** Mốc nhanh của "Thời gian"; không có = Tháng này (mặc định KiotViet). */
  period: z.enum(DATE_PRESETS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  statuses: z.array(goodsReceiptStatusSchema).optional().catch(undefined),
  createdBy: z.array(z.string()).optional().catch(undefined),
  receiverIds: z.array(z.string()).optional().catch(undefined),
  invoiceNo: z.string().optional().catch(undefined),
  expenseTypeIds: z.array(z.string()).optional().catch(undefined),
  /** Tìm nâng cao (KiotViet ▾). */
  productQ: z.string().optional().catch(undefined),
  supplierQ: z.string().optional().catch(undefined),
  lotQ: z.string().optional().catch(undefined),
  noteQ: z.string().optional().catch(undefined),
  itemNoteQ: z.string().optional().catch(undefined),
  sort: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  /** Mở sẵn panel chi tiết của phiếu này (sau Hoàn thành / link ngoài). */
  expand: z.string().optional().catch(undefined),
})
export type GoodsReceiptsSearch = z.infer<typeof goodsReceiptsSearchSchema>

/** Mặc định như KiotViet: Phiếu tạm + Đã nhập hàng, ẩn phiếu hủy. */
export const DEFAULT_GR_STATUSES: GoodsReceiptStatus[] = ['draft', 'confirmed']
