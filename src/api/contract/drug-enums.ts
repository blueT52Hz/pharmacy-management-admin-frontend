import { z } from 'zod'

/** Dạng bào chế — danh sách đóng để tránh nhập tự do rồi lệch nhau. */
// `thuoc-mo`, `khac` thêm ở đợt 3 để khớp OINTMENT/OTHER của BE (xem api/adapters/dosage-form-map.ts).
export const dosageFormSchema = z.enum([
  'vien-nen', 'vien-nang', 'vien-sui', 'siro', 'thuoc-tiem',
  'kem-boi', 'thuoc-mo', 'thuoc-nho-mat', 'bot-pha', 'thuoc-dat', 'xit', 'khac',
])
export type DosageForm = z.infer<typeof dosageFormSchema>

export const DOSAGE_FORM_LABELS: Record<DosageForm, string> = {
  'vien-nen': 'Viên nén',
  'vien-nang': 'Viên nang',
  'vien-sui': 'Viên sủi',
  siro: 'Siro',
  'thuoc-tiem': 'Thuốc tiêm',
  'kem-boi': 'Kem bôi',
  'thuoc-mo': 'Thuốc mỡ',
  'thuoc-nho-mat': 'Thuốc nhỏ mắt',
  'bot-pha': 'Bột pha',
  'thuoc-dat': 'Thuốc đặt',
  xit: 'Thuốc xịt',
  khac: 'Khác',
}

export const drugStatusSchema = z.enum(['active', 'inactive'])
export type DrugStatus = z.infer<typeof drugStatusSchema>

/** Loại hàng. Không đổi sau khi tạo. "drug" trong code = hàng hóa nói chung. */
export const drugTypeSchema = z.enum(['drug', 'goods'])
export type DrugType = z.infer<typeof drugTypeSchema>
export const DRUG_TYPE_LABELS: Record<DrugType, string> = {
  drug: 'Thuốc',
  goods: 'Hàng hóa',
}

/** Bộ lọc tồn kho của panel lọc (tồn tại chi nhánh đang chọn). 'custom' = toán tử + giá trị. */
export const stockFilterSchema = z.enum(['all', 'in_stock', 'out_of_stock', 'below_min', 'above_max', 'custom'])
export type StockFilter = z.infer<typeof stockFilterSchema>
export const STOCK_FILTER_LABELS: Record<StockFilter, string> = {
  all: 'Tất cả',
  in_stock: 'Còn hàng trong kho',
  out_of_stock: 'Hết hàng trong kho',
  below_min: 'Dưới định mức tồn',
  above_max: 'Vượt định mức tồn',
  custom: 'Tùy chỉnh',
}

/** Toán tử của lọc tồn "Tùy chỉnh". */
export const stockOpSchema = z.enum(['lt', 'lte', 'eq', 'gt', 'gte'])
export type StockOp = z.infer<typeof stockOpSchema>
export const STOCK_OP_LABELS: Record<StockOp, string> = {
  lt: 'Nhỏ hơn (<)',
  lte: 'Nhỏ hơn hoặc bằng (≤)',
  eq: 'Bằng (=)',
  gt: 'Lớn hơn (>)',
  gte: 'Lớn hơn hoặc bằng (≥)',
}

/** Đơn vị trọng lượng hàng hóa. */
export const weightUnitSchema = z.enum(['g', 'kg'])
export type WeightUnit = z.infer<typeof weightUnitSchema>

/** Giá trị đặc biệt trong bộ lọc locationIds: hàng chưa gắn vị trí nào. */
export const NO_LOCATION = 'none'

/** 7 ô tìm nâng cao (kết hợp AND) — tên khoá trùng tên query param. */
export const DRUG_ADVANCED_SEARCH_KEYS = [
  'qCodeName', 'qBarcode', 'qRegistration', 'qLot', 'qGeneric', 'qManufacturer', 'qNote',
] as const
export type DrugAdvancedSearchKey = (typeof DRUG_ADVANCED_SEARCH_KEYS)[number]
export const DRUG_ADVANCED_SEARCH_LABELS: Record<DrugAdvancedSearchKey, string> = {
  qCodeName: 'Mã, tên hàng',
  qBarcode: 'Mã vạch',
  qRegistration: 'Số đăng ký',
  qLot: 'Số lô, hạn sử dụng',
  qGeneric: 'Hoạt chất, hàm lượng',
  qManufacturer: 'Hãng sản xuất',
  qNote: 'Mô tả, ghi chú',
}

/** Trường tìm kiếm nâng cao ở Danh sách hàng hóa. */
export const drugSearchFieldSchema = z.enum(['code_name', 'registration', 'generic', 'manufacturer'])
export type DrugSearchField = z.infer<typeof drugSearchFieldSchema>
export const DRUG_SEARCH_FIELD_LABELS: Record<DrugSearchField, string> = {
  code_name: 'Mã, tên hàng',
  registration: 'Số đăng ký',
  generic: 'Hoạt chất, hàm lượng',
  manufacturer: 'Hãng sản xuất',
}

/** Trường tìm ở màn tra cứu danh mục Dược quốc gia. */
export const nationalSearchFieldSchema = z.enum(['name', 'registration', 'generic', 'manufacturer'])
export type NationalSearchField = z.infer<typeof nationalSearchFieldSchema>

/** Lọc nguồn ở màn Danh sách thuốc: DQG = đồng bộ từ CSDL Dược quốc gia, MANUAL = thuốc tự thêm. */
export const drugSourceFilterSchema = z.enum(['DQG', 'MANUAL'])
export type DrugSourceFilter = z.infer<typeof drugSourceFilterSchema>
