import { z } from 'zod'
import {
  dosageFormSchema, drugSearchFieldSchema, drugSortKeySchema, drugStatusSchema, drugTypeSchema,
  sortDirSchema, stockFilterSchema, stockOpSchema,
} from '@/api/contract'

/** Search params của /products. Key phải khớp chỗ đọc ở products-filter-panel và drugs-table. */
export const productsSearchSchema = z.object({
  page: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  filter: z.string().optional(),
  searchField: drugSearchFieldSchema.optional(),
  categoryIds: z.array(z.string()).optional(),
  dosageForms: z.array(dosageFormSchema).optional(),
  statuses: z.array(drugStatusSchema).optional(),
  types: z.array(drugTypeSchema).optional(),
  supplierIds: z.array(z.string()).optional(),
  stock: stockFilterSchema.optional(),
  /** Chỉ dùng khi stock='custom'. */
  stockOp: stockOpSchema.optional(),
  stockValue: z.number().int().optional(),
  /** YYYY-MM-DD (giờ địa phương). */
  createdFrom: z.string().optional(),
  createdTo: z.string().optional(),
  /** Có thể chứa 'none' = hàng không có vị trí. */
  locationIds: z.array(z.string()).optional(),
  // 7 ô tìm nâng cao — key trùng query param API.
  qCodeName: z.string().optional(),
  qBarcode: z.string().optional(),
  qRegistration: z.string().optional(),
  qLot: z.string().optional(),
  qGeneric: z.string().optional(),
  qManufacturer: z.string().optional(),
  qNote: z.string().optional(),
  /** Bấm tiêu đề cột: tăng → giảm → bỏ sắp xếp (như KiotViet). */
  sortBy: drugSortKeySchema.optional(),
  sortDir: sortDirSchema.optional(),
  rx: z.enum(['true', 'false']).optional(),
  lots: z.enum(['true', 'false']).optional(),
  /** nationalDrugId từ màn Danh sách thuốc: tự mở drawer tạo thuốc điền sẵn từ DQG. */
  addNational: z.string().optional(),
  /** Tab "Đã xoá" (BE 19/11, cần product:delete). */
  view: z.enum(['deleted']).optional(),
})
export type ProductsSearch = z.infer<typeof productsSearchSchema>
