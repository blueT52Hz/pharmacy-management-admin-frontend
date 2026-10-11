import { describe, expect, it } from 'vitest'
import type { PermissionCode, Session } from '@/api/contract'
import { can, canAccessBranch, visibleBranchIds } from './authz'

const mk = (
  permissions: PermissionCode[],
  branchIds: string[],
  isSuperAdmin = false
): Session => ({
  user: {
    id: 'u', username: 'u', fullName: 'U', email: 'u@x.vn',
    roleIds: ['r'], branchIds, isActive: true,
  },
  roles: [{ id: 'r', name: 'R' }],
  permissions,
  isSuperAdmin,
})

const ALL = ['b1', 'b2', 'b3']

describe('authz', () => {
  it('branch:access_all với branchIds rỗng truy cập được mọi chi nhánh', () => {
    const owner = mk(['branch:access_all'], [])
    expect(canAccessBranch(owner, 'b1')).toBe(true)
    expect(canAccessBranch(owner, 'b3')).toBe(true)
    expect(visibleBranchIds(owner, ALL)).toEqual(ALL)
  })

  it('không có access_all thì chỉ chi nhánh được gán', () => {
    const manager = mk([], ['b1', 'b2'])
    expect(canAccessBranch(manager, 'b1')).toBe(true)
    expect(canAccessBranch(manager, 'b3')).toBe(false)
    expect(visibleBranchIds(manager, ALL)).toEqual(['b1', 'b2'])
  })

  it('branchIds rỗng mà không có access_all thì không mở quyền gì', () => {
    const broken = mk(['sales_order:sell'], [])
    expect(canAccessBranch(broken, 'b1')).toBe(false)
    expect(visibleBranchIds(broken, ALL)).toEqual([])
  })

  it('can() chỉ đọc danh sách quyền, kể cả với superadmin', () => {
    expect(can(mk(['drug:view'], ['b1']), 'drug:view')).toBe(true)
    expect(can(mk(['drug:view'], ['b1']), 'drug:create')).toBe(false)
    expect(can(mk(['role:delete'], [], true), 'role:delete')).toBe(true)
    // Superadmin chỉ quản trị: không có quyền nghiệp vụ nào ngoài role của mình.
    expect(can(mk(['role:delete'], [], true), 'drug:view')).toBe(false)
    expect(can(null, 'drug:view')).toBe(false)
  })

  it('access_all không bị chặn bởi id lạ, nhưng danh sách rỗng vẫn ra rỗng', () => {
    expect(canAccessBranch(mk(['branch:access_all'], []), 'khong-ton-tai')).toBe(true)
    expect(visibleBranchIds(mk(['branch:access_all'], []), [])).toEqual([])
  })
})
