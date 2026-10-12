import { z } from 'zod'
import { stockCountStatusSchema, type StockCountStatus } from '@/api/contract'

/** Mốc thời gian nhanh của ô "Ngày tạo" (KiotViet). Mặc định: Tháng này. */
export const COUNT_PERIODS = ['today', 'this-week', 'this-month', 'last-month'] as const
export type CountPeriod = (typeof COUNT_PERIODS)[number]
export const COUNT_PERIOD_LABELS: Record<CountPeriod, string> = {
  today: 'Hôm nay',
  'this-week': 'Tuần này',
  'this-month': 'Tháng này',
  'last-month': 'Tháng trước',
}

/** Bộ lọc danh sách phiếu kiểm kho trên URL. Có from/to = "Tùy chỉnh" (bỏ qua period). */
export const stockCountsSearchSchema = z.object({
  code: z.string().optional().catch(undefined),
  period: z.enum(COUNT_PERIODS).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  statuses: z.array(stockCountStatusSchema).optional().catch(undefined),
  createdBy: z.array(z.string()).optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().optional().catch(undefined),
})
export type StockCountsSearch = z.infer<typeof stockCountsSearchSchema>

/** Mặc định như KiotViet: Phiếu tạm + Đã cân bằng kho, ẩn phiếu huỷ. */
export const DEFAULT_STATUSES: StockCountStatus[] = ['draft', 'completed']

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Khoảng ngày LOCAL (YYYY-MM-DD) của một mốc nhanh. Tuần bắt đầu thứ Hai. */
export function periodRange(p: CountPeriod, now = new Date()): { from: string; to: string } {
  const y = now.getFullYear()
  const m = now.getMonth()
  switch (p) {
    case 'today':
      return { from: ymd(now), to: ymd(now) }
    case 'this-week': {
      const monday = new Date(y, m, now.getDate() - ((now.getDay() + 6) % 7))
      return { from: ymd(monday), to: ymd(new Date(y, m, monday.getDate() + 6)) }
    }
    case 'this-month':
      return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) }
    case 'last-month':
      return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) }
  }
}
