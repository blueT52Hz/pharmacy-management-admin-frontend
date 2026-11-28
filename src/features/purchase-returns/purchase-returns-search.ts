import { z } from 'zod'
import { purchaseReturnStatusSchema, type PurchaseReturnStatus } from '@/api/contract'
import { DATE_PRESETS } from '@/lib/date-presets'

/** Bộ lọc danh sách phiếu trả hàng nhập trên URL. Có from/to = "Tùy chỉnh". */
export const purchaseReturnsSearchSchema = z.object({
  code: z.string().optional().catch(undefined),
  /** Mốc nhanh của "Thời gian"; không có = Tháng này (mặc định KiotViet). */
  period: z.enum(DATE_PRESETS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  statuses: z.array(purchaseReturnStatusSchema).optional().catch(undefined),
  createdBy: z.array(z.string()).optional().catch(undefined),
  returnerIds: z.array(z.string()).optional().catch(undefined),
  expenseTypeIds: z.array(z.string()).optional().catch(undefined),
  /** Tìm nâng cao (KiotViet ▾). */
  productQ: z.string().optional().catch(undefined),
  supplierQ: z.string().optional().catch(undefined),
  receiptQ: z.string().optional().catch(undefined),
  noteQ: z.string().optional().catch(undefined),
  sort: z.string().optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
  /** Mở sẵn panel chi tiết của phiếu này (sau Hoàn thành / link ngoài). */
  expand: z.string().optional().catch(undefined),
})
export type PurchaseReturnsSearch = z.infer<typeof purchaseReturnsSearchSchema>

/** Mặc định như KiotViet: Phiếu tạm + Đã trả hàng, ẩn phiếu huỷ. */
export const DEFAULT_PR_STATUSES: PurchaseReturnStatus[] = ['draft', 'completed']
