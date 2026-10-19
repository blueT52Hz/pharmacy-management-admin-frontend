import { z } from 'zod'
import { branchScopeSchema, permissionCodeSchema, type Session } from '@/api/contract'

/**
 * Ghép `Session` của FE từ hai endpoint BE (mock cũng trả đúng hình dạng này):
 * - `GET /auth/me`: bản ghi User — 1 `roleId`, 1 `branchId`, không có `username`.
 * - `GET /permission/me`: `role` (mã vai trò), `isSuperAdmin`, `permissions`, `branchId`, `branchScope`.
 * FE vẫn dùng mảng `roleIds` / `branchIds` nên giá trị đơn được bọc thành mảng 1 phần tử.
 */

export const beMeSchema = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  email: z.string().nullish(),
  phoneNumber: z.string().nullish(),
  status: z.string(),
  roleId: z.string(),
  branchId: z.string().nullish(),
  // Mock có thêm; BE không trả — dùng làm tên đăng nhập hiển thị nếu có.
  username: z.string().optional(),
})

export const bePermissionMeSchema = z.object({
  role: z.string(),
  isSuperAdmin: z.boolean(),
  permissions: z.array(z.string()),
  branchId: z.string().nullish(),
  branchScope: branchScopeSchema,
})

export function toSession(meRaw: unknown, permRaw: unknown): Session {
  const me = beMeSchema.parse(meRaw)
  const perm = bePermissionMeSchema.parse(permRaw)
  return {
    user: {
      id: me.id,
      // BE không trả username: lấy thứ gần nhất để hiển thị.
      username: me.username ?? me.email ?? me.phoneNumber ?? me.fullName,
      fullName: me.fullName,
      email: me.email ?? '',
      roleIds: [me.roleId],
      branchIds: me.branchId ? [me.branchId] : [],
      isActive: me.status === 'ACTIVE',
    },
    roles: [{ id: me.roleId, name: perm.role }],
    // Bỏ mã FE chưa biết thay vì làm hỏng cả phiên (BE có thể thêm mã trước FE).
    permissions: perm.permissions.flatMap((c) => {
      const parsed = permissionCodeSchema.safeParse(c)
      return parsed.success ? [parsed.data] : []
    }),
    isSuperAdmin: perm.isSuperAdmin,
    branchScope: perm.branchScope,
  }
}
