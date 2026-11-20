import { describe, expect, it } from 'vitest'
import type { PermissionCode, Session } from '@/api/contract'
import { can, canAccessAllBranches, canAccessBranch, canAny, canSeeCost, visibleBranchIds } from './authz'

/** Phạm vi chi nhánh do BE tính (`/permission/me.branchScope`) — thay cho quyền `branch:access_all` cũ. */
const mk = (
  permissions: PermissionCode[],
  branchIds: string[],
  branchScope: Session['branchScope'] = 'BRANCH',
  isSuperAdmin = false
): Session => ({
  user: {
    id: 'u', username: 'u', fullName: 'U', email: 'u@x.vn',
    roleIds: ['r'], branchIds, isActive: true,
  },
  roles: [{ id: 'r', name: 'R' }],
  permissions,
  isSuperAdmin,
  branchScope,
})

const ALL = ['b1', 'b2', 'b3']

describe('authz', () => {
  it('phạm vi ALL với branchIds rỗng truy cập được mọi chi nhánh', () => {
    const admin = mk([], [], 'ALL')
    expect(canAccessAllBranches(admin)).toBe(true)
    expect(canAccessBranch(admin, 'b1')).toBe(true)
    expect(canAccessBranch(admin, 'b3')).toBe(true)
    expect(visibleBranchIds(admin, ALL)).toEqual(ALL)
  })

  it('phạm vi BRANCH chỉ chi nhánh được gán', () => {
    const manager = mk([], ['b1', 'b2'])
    expect(canAccessAllBranches(manager)).toBe(false)
    expect(canAccessBranch(manager, 'b1')).toBe(true)
    expect(canAccessBranch(manager, 'b3')).toBe(false)
    expect(visibleBranchIds(manager, ALL)).toEqual(['b1', 'b2'])
  })

  it('phạm vi BRANCH mà branchIds rỗng thì không ở đâu cả', () => {
    const broken = mk(['order:create'], [])
    expect(canAccessBranch(broken, 'b1')).toBe(false)
    expect(visibleBranchIds(broken, ALL)).toEqual([])
  })

  it('can() chỉ đọc danh sách quyền server trả (SUPER_ADMIN nhận đủ mã từ BE)', () => {
    expect(can(mk(['product:read'], ['b1']), 'product:read')).toBe(true)
    expect(can(mk(['product:read'], ['b1']), 'product:create')).toBe(false)
    expect(can(mk(['permission:update'], [], 'ALL', true), 'permission:update')).toBe(true)
    expect(can(mk(['permission:update'], [], 'ALL', true), 'product:read')).toBe(false)
    expect(can(null, 'product:read')).toBe(false)
  })

  it('canAny / canSeeCost', () => {
    expect(canAny(mk(['order:read'], ['b1']), ['order:pay', 'order:read'])).toBe(true)
    expect(canSeeCost(mk(['goods-receipt:read'], ['b1']))).toBe(false)
    expect(canSeeCost(mk(['goods-receipt:create'], ['b1']))).toBe(true)
    expect(canSeeCost(mk(['price-book:update'], ['b1']))).toBe(true)
  })

  it('phạm vi ALL không bị chặn bởi id lạ, nhưng danh sách rỗng vẫn ra rỗng', () => {
    expect(canAccessBranch(mk([], [], 'ALL'), 'khong-ton-tai')).toBe(true)
    expect(visibleBranchIds(mk([], [], 'ALL'), [])).toEqual([])
  })
})
