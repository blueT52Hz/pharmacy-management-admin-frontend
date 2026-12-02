import { z } from 'zod'
import { DATE_PRESETS } from '@/lib/date-presets'

const str = z.string().optional().catch(undefined)
const amount = z.number().nonnegative().optional().catch(undefined)
const preset = z.enum(DATE_PRESETS).optional().catch(undefined)

/**
 * Bộ lọc danh sách KH trên URL - tên trùng query của GET /customers/list (mock). Bản BE chỉ lọc: từ khoá, chi nhánh,
 * nhóm, trạng thái, người tạo, ngày tạo; các bộ lọc còn lại (loại, giới tính, sinh nhật...) chỉ có ở mock.
 * Không có = mặc định KiotViet (Đang hoạt động, mọi khoảng thời gian = Toàn thời gian).
 * Mỗi khoảng ngày: `<x>` (mốc nhanh) hoặc `<x>From`/`<x>To` (Tùy chỉnh).
 */
export const customersSearchSchema = z.object({
  q: str,
  /** Chi nhánh đang xem: không có = chi nhánh đang làm việc, 'all' = toàn chuỗi, còn lại = id một chi nhánh. */
  branchId: str,
  groupId: str,
  createdBy: str,
  type: z.enum(['individual', 'company']).optional().catch(undefined),
  gender: z.enum(['male', 'female']).optional().catch(undefined),
  /** Khu vực giao hàng (tỉnh/thành của địa chỉ nhận hàng). */
  province: str,
  /** Không có = Đang hoạt động. */
  status: z.enum(['inactive', 'all']).optional().catch(undefined),
  created: preset,
  createdFrom: str,
  createdTo: str,
  birthday: preset,
  birthdayFrom: str,
  birthdayTo: str,
  lastTx: preset,
  lastTxFrom: str,
  lastTxTo: str,
  /** Khoảng thời gian tính Tổng bán. */
  sales: preset,
  salesFrom: str,
  salesTo: str,
  salesMin: amount,
  salesMax: amount,
  /** 'code' | 'name' | 'totalSales' (tiền tố '-' giảm dần); không có = mới tạo trước. */
  sort: str,
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
})
export type CustomersSearch = z.infer<typeof customersSearchSchema>

/** Bốn khoảng ngày của cột lọc — tiền tố tham số URL. */
export type CustomerDateKey = 'created' | 'birthday' | 'lastTx' | 'sales'
