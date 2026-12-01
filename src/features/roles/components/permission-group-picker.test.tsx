import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { GRANTABLE_PERMISSIONS, PERMISSIONS, SUPER_ADMIN_ONLY_PERMISSIONS } from '@/api/contract'
import { PermissionGroupPicker } from './permission-group-picker'

describe('PermissionGroupPicker', () => {
  it('không hiện quyền chỉ Quản trị toàn hệ thống (dqg:connect), vẫn hiện dqg:read', async () => {
    const s = await render(<PermissionGroupPicker value={[]} onChange={vi.fn()} />)
    await expect.element(s.getByText('dqg:read')).toBeInTheDocument()
    expect(s.getByText('dqg:connect').query()).toBeNull()
  })

  it('danh mục cấp được bỏ đúng các quyền chỉ superadmin, PermissionCode vẫn giữ', () => {
    expect(SUPER_ADMIN_ONLY_PERMISSIONS).toContain('dqg:connect')
    expect(PERMISSIONS.some((p) => p.code === 'dqg:connect')).toBe(true)
    expect(GRANTABLE_PERMISSIONS.some((p) => p.code === 'dqg:connect')).toBe(false)
    expect(GRANTABLE_PERMISSIONS.length).toBe(PERMISSIONS.length - SUPER_ADMIN_ONLY_PERMISSIONS.length)
  })

  it('đổi lựa chọn không đẩy quyền chỉ superadmin vào payload', async () => {
    const onChange = vi.fn()
    const s = await render(<PermissionGroupPicker value={['dqg:connect', 'dqg:read']} onChange={onChange} />)
    await s.getByLabelText('Xem ghép mã và nhật ký liên thông Dược Quốc gia').click()
    expect(onChange).toHaveBeenCalledWith([])
  })
})
