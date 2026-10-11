import type { Branch } from '@/api/contract'

export const seedBranches = (): Branch[] => [
  { id: 'b1', code: 'CN01', name: 'Nhà thuốc Trung tâm', address: '12 Nguyễn Trãi, Hà Nội', phone: '02412345678', isActive: true },
  { id: 'b2', code: 'CN02', name: 'Chi nhánh Cầu Giấy', address: '88 Xuân Thủy, Hà Nội', phone: '02487654321', isActive: true },
  { id: 'b3', code: 'CN03', name: 'Chi nhánh Hà Đông', address: '5 Quang Trung, Hà Nội', phone: '02411223344', isActive: true },
]
