import type { DrugCategory } from '@/api/contract'

/** Cây 3 cấp (spec §6). Giữ id cũ để thuốc seed không đổi. */
export const seedDrugCategories = (): DrugCategory[] => [
  { id: 'c-tan-duoc', name: 'Tân dược', parentId: null },
  { id: 'c-giam-dau', name: 'Giảm đau, hạ sốt', parentId: 'c-tan-duoc' },
  { id: 'c-khang-sinh', name: 'Kháng sinh', parentId: 'c-tan-duoc' },
  { id: 'c-beta-lactam', name: 'Beta-lactam', parentId: 'c-khang-sinh' },
  { id: 'c-tieu-hoa', name: 'Tiêu hoá', parentId: 'c-tan-duoc' },
  { id: 'c-ho-hap', name: 'Hô hấp', parentId: 'c-tan-duoc' },
  { id: 'c-tim-mach', name: 'Tim mạch', parentId: 'c-tan-duoc' },
  { id: 'c-da-lieu', name: 'Da liễu', parentId: 'c-tan-duoc' },
  { id: 'c-mat', name: 'Mắt', parentId: 'c-tan-duoc' },
  { id: 'c-vitamin', name: 'Vitamin và khoáng chất', parentId: 'c-tan-duoc' },
  { id: 'c-tpcn', name: 'Thực phẩm chức năng', parentId: null },
  { id: 'c-dinh-duong', name: 'Sữa và dinh dưỡng', parentId: 'c-tpcn' },
  { id: 'c-vat-tu', name: 'Vật tư y tế', parentId: null },
  { id: 'c-thiet-bi', name: 'Thiết bị y tế', parentId: 'c-vat-tu' },
]
