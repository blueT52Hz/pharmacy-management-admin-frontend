import { describe, expect, it } from 'vitest'
import {
  apiErrorSchema, branchSchema, createUserSchema, loginRequestSchema,
  permissionCodeSchema, userSchema,
} from './index'

describe('contract', () => {
  it('chỉ nhận mã quyền có trong danh mục', () => {
    expect(permissionCodeSchema.parse('product:read')).toBe('product:read')
    expect(permissionCodeSchema.parse('order:void')).toBe('order:void')
    expect(() => permissionCodeSchema.parse('product:fly')).toThrow()
  })

  it('branch cần code và name', () => {
    expect(() =>
      branchSchema.parse({ id: 'b1', code: '', name: 'CN1', isActive: true })
    ).toThrow()
  })

  // Như BE: mỗi user đúng một vai trò (`roleCode`) và tối đa một chi nhánh — vai trò toàn chuỗi không gắn chi nhánh.
  it('user một vai trò, chi nhánh có thể trống (vai trò toàn chuỗi)', () => {
    const u = userSchema.parse({
      id: 'u1', username: 'admin', fullName: 'Quản trị', phoneNumber: '0900000001', email: null, address: null,
      dateOfBirth: null, gender: null, status: 'ACTIVE', roleCode: 'ADMIN', roleName: 'Quản trị viên', roleLevel: 80,
      branchId: null, branchName: null, createdAt: '2026-11-01T00:00:00.000Z',
    })
    expect(u.roleCode).toBe('ADMIN')
    expect(u.branchId).toBeNull()
  })

  it('tạo user bắt buộc chọn vai trò', () => {
    expect(() =>
      createUserSchema.parse({
        username: 'ds2', fullName: 'Dược sĩ', phoneNumber: '0912345678',
        roleCode: '', branchId: 'b1', password: 'matkhau123',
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
