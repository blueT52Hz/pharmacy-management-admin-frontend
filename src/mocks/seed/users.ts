import type { Gender, UserStatus } from '@/api/contract'

/** Mật khẩu dùng chung cho mọi user SEED: 'matkhau123'. User tạo từ UI có mật khẩu riêng. */
export const DEMO_PASSWORD = 'matkhau123'

/**
 * User trong store mock — hình dạng phẳng như bảng BE: 1 vai trò (`roleCode`), tối đa 1 chi nhánh.
 * `roleName`/`roleLevel`/`branchName` KHÔNG lưu, tính lúc trả response (xem mocks/lib/user-view.ts).
 * `deletedAt` có giá trị = xoá mềm: ẩn khỏi danh sách, không đăng nhập được, vẫn tra được tên trên chứng từ cũ.
 */
export interface StoredUser {
  id: string
  username: string
  fullName: string
  phoneNumber: string
  email: string | null
  address: string | null
  dateOfBirth: string | null
  gender: Gender | null
  status: UserStatus
  roleCode: string
  branchId: string | null
  createdAt: string
  deletedAt?: string
}

const base = {
  address: null,
  dateOfBirth: null,
  gender: null,
  status: 'ACTIVE' as const,
  createdAt: '2026-10-01T00:00:00.000Z',
}

/** Giống BE: vai trò gắn chi nhánh thì đúng 1 chi nhánh, vai trò toàn chuỗi để trống. */
export const seedUsers = (): StoredUser[] => [
  { ...base, id: 'u0', username: 'superadmin', fullName: 'Quản trị hệ thống', phoneNumber: '0900000000', email: 'admin@nhathuoc.vn', roleCode: 'SUPER_ADMIN', branchId: null },
  { ...base, id: 'u1', username: 'chuhieuthuoc', fullName: 'Nguyễn Văn Chủ', phoneNumber: '0900000001', email: 'chu@nhathuoc.vn', roleCode: 'ADMIN', branchId: null },
  { ...base, id: 'u2', username: 'quanly1', fullName: 'Trần Thị Quản', phoneNumber: '0900000002', email: 'quanly@nhathuoc.vn', roleCode: 'PHARMACY_MANAGER', branchId: 'b1' },
  { ...base, id: 'u3', username: 'duocsi1', fullName: 'Lê Văn Dược', phoneNumber: '0900000003', email: 'duocsi@nhathuoc.vn', roleCode: 'SALES_STAFF', branchId: 'b1' },
  { ...base, id: 'u4', username: 'thukho1', fullName: 'Phạm Thị Kho', phoneNumber: '0900000004', email: 'thukho@nhathuoc.vn', roleCode: 'PHARMACY_MANAGER', branchId: 'b2' },
]
