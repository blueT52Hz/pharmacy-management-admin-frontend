import { z } from 'zod'
import { idSchema } from './common'

/**
 * Lô thuộc về THUỐC, không thuộc chi nhánh — cùng một lô có thể nằm ở nhiều
 * chi nhánh (cần cho điều chuyển ở Plan 06). Tồn theo chi nhánh ở StockLevel.
 * Duy nhất theo (drugId, lotNumber).
 */
export const lotSchema = z.object({
  id: idSchema,
  drugId: idSchema,
  lotNumber: z.string().min(1, 'Thiếu số lô'),
  mfgDate: z.string().min(1, 'Thiếu ngày sản xuất'),
  expDate: z.string().min(1, 'Thiếu hạn dùng'),
})
export type Lot = z.infer<typeof lotSchema>
