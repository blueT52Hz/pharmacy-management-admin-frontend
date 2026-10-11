import type { DrugCategory } from '@/api/contract'

export const seedDrugCategories = (): DrugCategory[] => [
  { id: 'c-giam-dau', name: 'Giảm đau, hạ sốt', parentId: null },
  { id: 'c-khang-sinh', name: 'Kháng sinh', parentId: null },
  { id: 'c-tieu-hoa', name: 'Tiêu hoá', parentId: null },
  { id: 'c-ho-hap', name: 'Hô hấp', parentId: null },
  { id: 'c-tim-mach', name: 'Tim mạch', parentId: null },
  { id: 'c-vitamin', name: 'Vitamin và khoáng chất', parentId: null },
  { id: 'c-da-lieu', name: 'Da liễu', parentId: null },
  { id: 'c-mat', name: 'Mắt', parentId: null },
]
