import type { DrugCategory } from '@/api/contract'

/** Nhóm trong store mock. Xoá mềm như BE: `deletedAt` ẩn khỏi `/api/category`. */
export type StoredDrugCategory = Omit<DrugCategory, 'productCount'> & { deletedAt?: string }

const cat = (id: string, code: string, name: string, parentId: string | null, sortOrder: number): StoredDrugCategory =>
  ({ id, code, name, parentId, sortOrder, status: 'ACTIVE' })

/** Cây 3 cấp (spec §6). Giữ id cũ để thuốc seed không đổi. */
export const seedDrugCategories = (): StoredDrugCategory[] => [
  cat('c-tan-duoc', 'TAN_DUOC', 'Tân dược', null, 1),
  cat('c-giam-dau', 'GIAM_DAU', 'Giảm đau, hạ sốt', 'c-tan-duoc', 1),
  cat('c-khang-sinh', 'KHANG_SINH', 'Kháng sinh', 'c-tan-duoc', 2),
  cat('c-beta-lactam', 'BETA_LACTAM', 'Beta-lactam', 'c-khang-sinh', 1),
  cat('c-tieu-hoa', 'TIEU_HOA', 'Tiêu hoá', 'c-tan-duoc', 3),
  cat('c-ho-hap', 'HO_HAP', 'Hô hấp', 'c-tan-duoc', 4),
  cat('c-tim-mach', 'TIM_MACH', 'Tim mạch', 'c-tan-duoc', 5),
  cat('c-da-lieu', 'DA_LIEU', 'Da liễu', 'c-tan-duoc', 6),
  cat('c-mat', 'MAT', 'Mắt', 'c-tan-duoc', 7),
  cat('c-vitamin', 'VITAMIN', 'Vitamin và khoáng chất', 'c-tan-duoc', 8),
  cat('c-tpcn', 'TPCN', 'Thực phẩm chức năng', null, 2),
  cat('c-dinh-duong', 'DINH_DUONG', 'Sữa và dinh dưỡng', 'c-tpcn', 1),
  cat('c-vat-tu', 'VAT_TU', 'Vật tư y tế', null, 3),
  cat('c-thiet-bi', 'THIET_BI', 'Thiết bị y tế', 'c-vat-tu', 1),
]
