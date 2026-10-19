import type { Branch } from '@/api/contract'

/**
 * Chi nhánh trong store mock. Xoá mềm như BE: `deletedAt` ẩn khỏi `/api/branch` nhưng vẫn giữ bản ghi
 * để các mock khác (phiếu, báo cáo…) còn tra được tên chi nhánh cũ.
 */
export type StoredBranch = Branch & { deletedAt?: string }

const createdAt = '2026-01-01T01:00:00.000Z'
const openingHours = '07:00 - 22:00'

export const seedBranches = (): StoredBranch[] => [
  { id: 'b1', code: 'CN01', name: 'Nhà thuốc Trung tâm', address: '12 Nguyễn Trãi, Hà Nội', phone: '02412345678', email: 'trungtam@nhathuoc.vn', openingHours, status: 'ACTIVE', createdAt },
  { id: 'b2', code: 'CN02', name: 'Chi nhánh Cầu Giấy', address: '88 Xuân Thủy, Hà Nội', phone: '02487654321', email: 'caugiay@nhathuoc.vn', openingHours, status: 'ACTIVE', createdAt },
  { id: 'b3', code: 'CN03', name: 'Chi nhánh Hà Đông', address: '5 Quang Trung, Hà Nội', phone: '02411223344', email: null, openingHours, status: 'ACTIVE', createdAt },
]
