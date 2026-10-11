import { describe, expect, it } from 'vitest'
import {
  apiErrorSchema, branchSchema, createUserSchema, loginRequestSchema,
  permissionCodeSchema, userSchema,
} from './index'

describe('contract', () => {
  it('chỉ nhận mã quyền có trong danh mục', () => {
    expect(permissionCodeSchema.parse('drug:view')).toBe('drug:view')
    expect(() => permissionCodeSchema.parse('drug:fly')).toThrow()
  })

  it('branch cần code và name', () => {
    expect(() =>
      branchSchema.parse({ id: 'b1', code: '', name: 'CN1', isActive: true })
    ).toThrow()
  })

  it('user mang danh sách roleIds, branchIds rỗng hợp lệ ở mức contract', () => {
    const u = userSchema.parse({
      id: 'u1', username: 'owner', fullName: 'Chủ', email: 'o@x.vn',
      roleIds: ['r-owner'], branchIds: [], isActive: true,
    })
    expect(u.roleIds).toEqual(['r-owner'])
  })

  it('tạo user bắt buộc ít nhất 1 vai trò', () => {
    expect(() =>
      createUserSchema.parse({
        username: 'ds2', fullName: 'Dược sĩ', email: 'd@x.vn',
        roleIds: [], branchIds: ['b1'], password: 'matkhau123',
      })
    ).toThrow()
  })

  it('login cần username và password tối thiểu 6 ký tự', () => {
    expect(() =>
      loginRequestSchema.parse({ username: 'a', password: '123' })
    ).toThrow()
  })

  it('apiError có code và message', () => {
    const e = apiErrorSchema.parse({ code: 'INSUFFICIENT_STOCK', message: 'Không đủ tồn' })
    expect(e.code).toBe('INSUFFICIENT_STOCK')
  })

  it('message lỗi là tiếng Việt, không phải mặc định của zod', () => {
    const r = loginRequestSchema.safeParse({ username: 'a', password: '1' })
    expect(r.success).toBe(false)
    const messages = r.error!.issues.map((i) => i.message)
    // Không được lọt message mặc định kiểu ">=3 characters"
    expect(messages.some((m) => /characters/i.test(m))).toBe(false)
    expect(messages.join(' ')).toContain('Tên đăng nhập')
    expect(messages.join(' ')).toContain('Mật khẩu')
  })
})
