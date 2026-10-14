import type { SupplierGroup } from '@/api/contract'

export const seedSupplierGroups = (): SupplierGroup[] => [
  { id: 'sg-1', name: 'Công ty sản xuất', note: '' },
  { id: 'sg-2', name: 'Nhà phân phối', note: '' },
  { id: 'sg-3', name: 'Đại lý/Nhà thuốc sỉ', note: '' },
]
