import type { User } from '@/api/contract'
import { SUPER_ADMIN_ROLE_ID } from './roles'

/** Mật khẩu dùng chung cho mọi user SEED: 'matkhau123'. User tạo từ UI có mật khẩu riêng. */
export const DEMO_PASSWORD = 'matkhau123'

/** Giống BE: mỗi user đúng 1 vai trò; vai trò gắn chi nhánh thì đúng 1 chi nhánh, vai trò toàn chuỗi để trống. */
export const seedUsers = (): User[] => [
  { id: 'u0', username: 'superadmin', fullName: 'Quản trị hệ thống', email: 'admin@nhathuoc.vn', roleIds: [SUPER_ADMIN_ROLE_ID], branchIds: [], isActive: true },
  { id: 'u1', username: 'chuhieuthuoc', fullName: 'Nguyễn Văn Chủ', email: 'chu@nhathuoc.vn', roleIds: ['r-admin'], branchIds: [], isActive: true },
  { id: 'u2', username: 'quanly1', fullName: 'Trần Thị Quản', email: 'quanly@nhathuoc.vn', roleIds: ['r-manager'], branchIds: ['b1'], isActive: true },
  { id: 'u3', username: 'duocsi1', fullName: 'Lê Văn Dược', email: 'duocsi@nhathuoc.vn', roleIds: ['r-sales'], branchIds: ['b1'], isActive: true },
  { id: 'u4', username: 'thukho1', fullName: 'Phạm Thị Kho', email: 'thukho@nhathuoc.vn', roleIds: ['r-manager'], branchIds: ['b2'], isActive: true },
]
